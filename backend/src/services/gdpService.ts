import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Domain, GdpChatMessage, GdpReference } from '@landscape/shared';
import { getDb } from '../db.js';
import { chatCompletionWithTools, isOpenAiConfigured, OpenAiNotConfiguredError, type OpenAiMessage } from './openai.js';
import * as gdpFactorsService from './gdpFactorsService.js';
import { gdpAgentActionSchema, type GdpAgentAction } from './actionSchemas.js';
import { applyBatch, type ActionOutcome } from './modelMutationService.js';
import { buildIssueAreaAudit } from './auditService.js';
import { logProviderCall } from './providerRouter.js';

export { isOpenAiConfigured, OpenAiNotConfiguredError };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GDP_REFERENCE_PATH = path.resolve(__dirname, '../../data/gdpReference.json');

export function getGdpReference(): GdpReference {
  return JSON.parse(fs.readFileSync(GDP_REFERENCE_PATH, 'utf-8'));
}

export interface CurrentLevel {
  indicatorId: string;
  indicatorName: string;
  unit: string;
  nationalAverage: number;
  referencePeriod: string;
  isPlaceholder: boolean;
}

/** National average per indicator in a domain, pulled from the platform's own
 * Phase 1 data — per the brief, current levels must be reused, not re-derived. */
export function getCurrentLevelsForDomain(domain: Domain): CurrentLevel[] {
  const db = getDb();
  const indicatorRows = db.prepare('SELECT indicator_id, indicator_name, unit FROM indicators WHERE domain = ?').all(domain) as {
    indicator_id: string;
    indicator_name: string;
    unit: string;
  }[];

  return indicatorRows.map((ind) => {
    const agg = db
      .prepare(
        `SELECT AVG(value) AS avgValue, MAX(reference_period) AS refPeriod, MIN(is_placeholder) AS allPlaceholder
         FROM observations
         WHERE indicator_id = ? AND district_lgd_code IS NULL
           AND reference_period = (
             SELECT MAX(reference_period) FROM observations WHERE indicator_id = ? AND district_lgd_code IS NULL
           )`
      )
      .get(ind.indicator_id, ind.indicator_id) as { avgValue: number | null; refPeriod: string | null; allPlaceholder: number | null };

    return {
      indicatorId: ind.indicator_id,
      indicatorName: ind.indicator_name,
      unit: ind.unit,
      nationalAverage: agg.avgValue !== null ? Math.round(agg.avgValue * 10) / 10 : 0,
      referencePeriod: agg.refPeriod ?? 'unknown',
      isPlaceholder: agg.allPlaceholder !== 1,
    };
  });
}

function buildSystemPrompt(domain: Domain, currentLevels: CurrentLevel[], reference: GdpReference): string {
  const issueAreaRef = reference.issueAreas[domain];
  const levelsText = currentLevels
    .map((l) => `- ${l.indicatorName}: ${l.nationalAverage} ${l.unit} (${l.referencePeriod}${l.isPlaceholder ? ', PLACEHOLDER demo data' : ''})`)
    .join('\n');
  const govTargetsText = issueAreaRef.governmentTargets.length
    ? issueAreaRef.governmentTargets.map((t) => `- ${t.label}: ${t.targetValue ?? 'unknown'} by ${t.targetYear ?? 'unknown'} (${t.sourceNote})`).join('\n')
    : `None curated yet. ${issueAreaRef.needsCurationNote}`;

  return `You are an economic analysis assistant embedded in "Landscape Intelligence," a Bridgespan India development-indicators platform, operating a bottom-up factor-by-factor GDP-upswing model for the "${domain}" issue area. Every number is editable and sourced — you never invent a number, you research or ask for one.

Current platform data for this issue area (national averages, from the platform's own indicator database):
${levelsText || 'No indicators loaded for this domain yet.'}

Curated government targets/commitments for this issue area:
${govTargetsText}

How to work:
1. Figure out whether the consultant's message is a question, a create/update command, a research request, a calculation/explanation request, or a finalize/audit request.
2. You have two KINDS of tools: (a) "propose_*" tools, which ask a specialist economic-reasoning pass (DeepSeek) to draft a candidate factor/indicators/rationale/critique — these never write anything, they only return a suggestion for you to review; (b) typed action tools (create_factor, update_indicator_field, research_*, set_*, finalize_indicator, audit_*, etc.), which actually mutate or query the model. For "add a factor" style requests, call a propose_* tool FIRST, then turn its answer into the typed create_factor/create_indicator calls — don't skip straight to inventing a factor yourself.
3. Never calculate a GDP number, CAGR, or population total yourself — those come back from the tools already computed by the deterministic engine. You only explain what the numbers mean.
4. Every researched number needs a real source; if a research tool comes back empty/failed, say so and ask the consultant to enter a value manually — never fill in a guess.
5. When a proposed target/benchmark looks inconsistent (e.g. a target below the current value for a higher-is-better indicator), the tool call will come back with a warning — surface it to the consultant plainly and ask if they meant something else, rather than silently "fixing" it.
6. After acting, give a short, concrete, consulting-toned summary of exactly what changed (names, values, warnings) so the consultant can catch a mistake and correct you next turn.

Keep responses concise.`;
}

function summarizeGdpState(domain: Domain): string {
  const factors = gdpFactorsService.listFactors(domain);
  const macro = gdpFactorsService.getMacroSettings();
  const factorsSummary = factors.map((f) => ({
    factorId: f.id,
    name: f.name,
    indicators: f.indicators.map((i) => ({
      indicatorId: i.id,
      name: i.name,
      unit: i.unit,
      directionality: i.directionality,
      finalized: i.finalized,
      current: i.current.value,
      expected: i.expected.value,
      potential: i.potential.value,
      eligiblePopulationMn: i.eligiblePopulation.value,
      careerDurationYears: i.careerDurationYears,
      monetizedValueUsdBn: i.monetizedValue,
      lifetimePvUsdBn: i.lifetimePresentValue,
      warnings: i.warnings,
    })),
  }));

  return `Current state for "${domain}" (use these exact factorId/indicatorId values when calling tools — never guess an id):
Macro: gdpToday=$${macro.gdpToday.value ?? 'unset'}Bn, gdpProjection(aspirational)${macro.targetYear}=$${macro.gdpProjection2047.value ?? 'unset'}Bn, gdpBau${macro.targetYear}=$${macro.gdpBau2047.value ?? 'unset'}Bn, gdpPerCapita(BAU)${macro.targetYear}=$${macro.gdpPerCapita2047.value ?? 'unset'}/person.
Factors and indicators (JSON): ${JSON.stringify(factorsSummary)}`;
}

// --- Tool definitions for OpenAI. Two kinds: propose_* (DeepSeek-backed,
// non-mutating suggestions) and typed action tools (one per actionSchemas.ts
// shape, every argument validated by the corresponding Zod schema before
// modelMutationService touches the database). ---

const PROPOSE_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'propose_upswing_factor',
      description: "Ask the economic-reasoning specialist (DeepSeek) to draft a defensible GDP upswing factor for this issue area. Read-only — does not create anything. Call create_factor afterward with the chosen name/rationale.",
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_indicators_for_factor',
      description: 'Ask the economic-reasoning specialist (DeepSeek) to draft candidate measurable indicators for an existing factor. Read-only. Call create_indicator afterward for each one you choose to keep.',
      parameters: { type: 'object', properties: { factorId: { type: 'number' }, factorName: { type: 'string' } }, required: ['factorId', 'factorName'] },
    },
  },
];

const ACTION_TOOLS = [
  { name: 'create_factor', description: 'Create a new GDP upswing factor.', properties: { name: { type: 'string' }, rationale: { type: 'string' } }, required: ['name'] },
  { name: 'rename_factor', description: 'Rename an existing factor.', properties: { factorId: { type: 'number' }, name: { type: 'string' } }, required: ['factorId', 'name'] },
  { name: 'update_factor_rationale', description: "Set a factor's rationale text.", properties: { factorId: { type: 'number' }, rationale: { type: 'string' } }, required: ['factorId', 'rationale'] },
  { name: 'expand_factor_rationale', description: 'Ask the reasoning specialist to expand a factor rationale into a fuller narrative and save it.', properties: { factorId: { type: 'number' } }, required: ['factorId'] },
  { name: 'delete_factor', description: 'Delete a factor and all of its indicators. Destructive.', properties: { factorId: { type: 'number' } }, required: ['factorId'] },
  {
    name: 'create_indicator',
    description: 'Add a measurable indicator to an existing factor.',
    properties: { factorId: { type: 'number' }, name: { type: 'string' }, unit: { type: 'string' }, directionality: { type: 'string', enum: ['higher_is_better', 'lower_is_better'] } },
    required: ['factorId', 'name', 'unit'],
  },
  {
    name: 'update_indicator_field',
    description: "Edit an indicator's own fields directly (not research) — name, directionality, current/expected/potential values (percentage points), benchmark country, eligible population (millions), target population description, career/lag years, productivity factor. Only include fields you're setting.",
    properties: {
      indicatorId: { type: 'number' },
      name: { type: 'string' },
      directionality: { type: 'string', enum: ['higher_is_better', 'lower_is_better'] },
      current: { type: 'number' },
      expected: { type: 'number' },
      potential: { type: 'number' },
      benchmarkCountry: { type: 'string' },
      eligiblePopulationMn: { type: 'number' },
      targetPopulationDescription: { type: 'string' },
      careerDurationYears: { type: 'number' },
      benefitLagYears: { type: 'number' },
      productivityOutputFactor: { type: 'number' },
    },
    required: ['indicatorId'],
  },
  { name: 'delete_indicator', description: 'Delete an indicator. Destructive.', properties: { indicatorId: { type: 'number' } }, required: ['indicatorId'] },
  { name: 'research_indicator_current_state', description: "Research this indicator's current-state, expected-target, and benchmark values via Tinyfish (real external search) — unlocks monetization.", properties: { indicatorId: { type: 'number' } }, required: ['indicatorId'] },
  { name: 'research_indicator_benchmark', description: 'Same research pipeline as research_indicator_current_state — included as a separate action name per the product spec.', properties: { indicatorId: { type: 'number' } }, required: ['indicatorId'] },
  { name: 'finalize_indicator', description: 'Research and finalize one indicator (alias of research_indicator_current_state).', properties: { indicatorId: { type: 'number' } }, required: ['indicatorId'] },
  {
    name: 'research_macro_assumption',
    description: 'Trigger real research (Tinyfish) for a macro assumption.',
    properties: { assumption: { type: 'string', enum: ['gdp_per_capita_2047', 'gdp_bau_2047'] } },
    required: ['assumption'],
  },
  {
    name: 'set_macro_assumption',
    description: 'Manually set macro GDP figures. gdpToday/gdpProjection2047/gdpBau2047 in USD Bn, gdpPerCapita2047 in USD/person.',
    properties: { gdpToday: { type: 'number' }, gdpProjection2047: { type: 'number' }, gdpBau2047: { type: 'number' }, gdpPerCapita2047: { type: 'number' } },
    required: [],
  },
  {
    name: 'set_population_mapping',
    description: "Set how an indicator's eligible population is resolved from the deterministic population model rather than researched per-indicator. method e.g. \"age_band_sum:20-44:2047\" or \"population_share:women:2047\" or \"population_share:sc\".",
    properties: { indicatorId: { type: 'number' }, method: { type: 'string' }, source: { type: 'string' }, segmentDescription: { type: 'string' } },
    required: ['indicatorId', 'method'],
  },
  {
    name: 'set_monetization_assumption',
    description: "Override an indicator's own monetization rates (leave unset to use the shared macro defaults). Rates are 0-1 fractions, not percentages.",
    properties: {
      indicatorId: { type: 'number' },
      productivityOutputFactor: { type: 'number' },
      participationFactorOverride: { type: 'number' },
      realizationRateOverride: { type: 'number' },
      employmentRateOverride: { type: 'number' },
      attributionRateOverride: { type: 'number' },
      overlapHaircutOverride: { type: 'number' },
      programCostHaircutOverride: { type: 'number' },
      annualWorkforceDropoffOverride: { type: 'number' },
      discountRateOverride: { type: 'number' },
      careerDurationYears: { type: 'number' },
      benefitLagYears: { type: 'number' },
    },
    required: ['indicatorId'],
  },
  { name: 'calculate_indicator', description: 'Force a recalculation read of one indicator (recalculation already happens automatically after every edit).', properties: { indicatorId: { type: 'number' } }, required: ['indicatorId'] },
  { name: 'calculate_factor', description: 'Recalculation read of a factor total.', properties: { factorId: { type: 'number' } }, required: ['factorId'] },
  { name: 'calculate_issue_area', description: 'Recalculation read of the whole issue area total.', properties: {}, required: [] },
  { name: 'explain_indicator', description: 'Generate a plain-language explanation of one indicator (rationale, gap, monetization) for the reply.', properties: { indicatorId: { type: 'number' } }, required: ['indicatorId'] },
  { name: 'explain_factor', description: 'Generate a plain-language explanation of one factor for the reply.', properties: { factorId: { type: 'number' } }, required: ['factorId'] },
  { name: 'audit_factor', description: 'Return the machine-readable audit for the whole issue area, then focus your reply on one factor.', properties: { factorId: { type: 'number' } }, required: ['factorId'] },
  { name: 'audit_issue_area', description: 'Return the full machine-readable audit for this issue area (model status, validation failures, research completeness, totals).', properties: {}, required: [] },
].map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description, parameters: { type: 'object', properties: t.properties, required: t.required } } }));

const GDP_CHAT_TOOLS = [...PROPOSE_TOOLS, ...ACTION_TOOLS];

const MUTATING_ACTION_TYPES = new Set([
  'create_factor', 'rename_factor', 'update_factor_rationale', 'expand_factor_rationale', 'delete_factor',
  'create_indicator', 'update_indicator_field', 'delete_indicator',
  'research_indicator_current_state', 'research_indicator_benchmark', 'finalize_indicator',
  'research_macro_assumption', 'set_macro_assumption', 'set_population_mapping', 'set_monetization_assumption',
]);

async function executeProposeTool(domain: Domain, name: string, args: Record<string, unknown>): Promise<string> {
  if (name === 'propose_upswing_factor') {
    logProviderCall('chat_propose_factor', 'deepseek');
    const suggestions = await gdpFactorsService.suggestFactors(domain);
    return JSON.stringify({ suggestions });
  }
  if (name === 'propose_indicators_for_factor') {
    logProviderCall('chat_propose_indicators', 'deepseek');
    const suggestions = await gdpFactorsService.suggestIndicators(domain, String(args.factorName));
    return JSON.stringify({ suggestions });
  }
  return `Unknown propose tool: ${name}`;
}

/** research_indicator_benchmark / finalize_indicator are aliases of the same underlying pipeline — the spec lists them as distinct action names, but they run the identical research_indicator_current_state action against the same indicator. */
function normalizeActionType(name: string): string {
  if (name === 'research_indicator_benchmark' || name === 'finalize_indicator') return 'research_indicator_current_state';
  return name;
}

function toGdpAgentAction(name: string, args: Record<string, unknown>): GdpAgentAction | null {
  const type = normalizeActionType(name);
  const candidate = { type, ...args };
  const parsed = gdpAgentActionSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

function summarizeOutcome(outcome: ActionOutcome): string {
  if (!outcome.applied) {
    return JSON.stringify({ ok: false, error: outcome.error, fieldErrors: outcome.fieldErrors });
  }
  return JSON.stringify({
    ok: true,
    warnings: outcome.warnings,
    factor: outcome.factor,
    indicator: outcome.indicator,
    macro: outcome.macro,
  });
}

const MAX_TOOL_ROUNDS = 8;

/**
 * The 10-step agent pipeline:
 * 1. Receive the user message (caller passes it in via `messages`).
 * 2. Load state (factors/macro/provenance) — summarizeGdpState.
 * 3. Intent classification is folded into OpenAI's own tool-selection choice
 *    (question -> no tool call; create/update/research/calculate/explain/
 *    finalize/audit -> the matching typed tool) rather than a separate
 *    up-front classification call.
 * 4. OpenAI proposes typed actions via tool-calling (GDP_CHAT_TOOLS).
 * 5. For factor/indicator creation, OpenAI is instructed to call a propose_*
 *    (DeepSeek-backed) tool first — see the system prompt and executeProposeTool.
 * 6. Every action argument is parsed through gdpAgentActionSchema (Zod) —
 *    malformed tool-call arguments never reach the database.
 * 7. modelMutationService.applyBatch validates (actionValidator) and applies
 *    transactionally (validate-all-before-apply-any).
 * 8. Every gdpFactorsService write recomputes deterministically as part of
 *    the same call — there is no separate "trigger recalc" step needed.
 * 9/10. Outcomes are fed back to OpenAI as tool results; its next turn
 *    produces the concise reply this function returns, alongside `changed`.
 */
export async function callGdpChat(domain: Domain, messages: GdpChatMessage[]): Promise<{ reply: string; changed: boolean }> {
  const reference = getGdpReference();
  const currentLevels = getCurrentLevelsForDomain(domain);
  const systemPrompt = `${buildSystemPrompt(domain, currentLevels, reference)}\n\n${summarizeGdpState(domain)}`;

  let convo: OpenAiMessage[] = messages.map((m) => ({ role: m.role, content: m.content }));
  let changed = false;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const msg = await chatCompletionWithTools(systemPrompt, convo, GDP_CHAT_TOOLS);
    logProviderCall('chat_turn', 'openai');
    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return { reply: msg.content ?? '', changed };
    }

    convo = [...convo, { role: 'assistant', content: msg.content, tool_calls: msg.tool_calls }];

    for (const call of msg.tool_calls) {
      const args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
      let result: string;

      try {
        if (call.function.name === 'propose_upswing_factor' || call.function.name === 'propose_indicators_for_factor') {
          result = await executeProposeTool(domain, call.function.name, args);
        } else if (call.function.name === 'audit_issue_area' || call.function.name === 'audit_factor') {
          result = JSON.stringify(buildIssueAreaAudit(domain));
        } else if (call.function.name === 'explain_indicator') {
          const row = gdpFactorsService.getIndicatorRow(Number(args.indicatorId));
          const factorRow = row ? gdpFactorsService.getFactorRow(row.factor_id) : undefined;
          result = JSON.stringify({ narrative: await gdpFactorsService.generateNarrative(domain, factorRow?.name ?? null), indicator: row ? gdpFactorsService.getIndicator(row.indicator_id) : null });
        } else if (call.function.name === 'explain_factor') {
          const factorRow = gdpFactorsService.getFactorRow(Number(args.factorId));
          result = JSON.stringify({ narrative: await gdpFactorsService.generateNarrative(domain, factorRow?.name ?? null) });
        } else {
          const action = toGdpAgentAction(call.function.name, args);
          if (!action) {
            result = JSON.stringify({ ok: false, error: `"${call.function.name}" arguments failed validation against its typed schema.` });
          } else {
            const [outcome] = await applyBatch(domain, [action], 'chat:openai+deepseek');
            result = summarizeOutcome(outcome);
            if (outcome.applied && MUTATING_ACTION_TYPES.has(action.type)) changed = true;
          }
        }
      } catch (err) {
        result = JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }

      convo = [...convo, { role: 'tool', content: result, tool_call_id: call.id }];
    }
  }

  return { reply: "I made several changes but hit my step limit for this turn — tell me to continue if there's more to do.", changed };
}
