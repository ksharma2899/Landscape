import type { GdpChatMessage } from '@landscape/shared';
import { getDb } from '../db.js';
import { chatCompletion } from './openai.js';

export interface InsightsFilterContext {
  domain: string | null;
  indicatorIds: string[];
  stateLgdCodes: string[];
  periods: string[];
}

interface IndicatorSnapshot {
  indicatorId: string;
  indicatorName: string;
  unit: string;
  nationalAverage: number | null;
  referencePeriod: string | null;
  isPlaceholder: boolean;
  stateValues: { stateName: string; value: number }[];
}

/** Pulls exactly the values the frontend would be showing for the current
 * selection — the system prompt is built from this, never re-derived, so
 * the chat can't drift from what's on screen. */
function getSnapshotForSelection(ctx: InsightsFilterContext): IndicatorSnapshot[] {
  if (!ctx.indicatorIds.length) return [];
  const db = getDb();

  return ctx.indicatorIds.map((indicatorId) => {
    const ind = db
      .prepare('SELECT indicator_name, unit FROM indicators WHERE indicator_id = ?')
      .get(indicatorId) as { indicator_name: string; unit: string } | undefined;

    // Both queries restrict to the latest reference_period: some indicators
    // now carry a real second data point (NFHS-4 alongside NFHS-5), and an
    // unfiltered AVG/row-set would blend or duplicate across two years.
    const agg = db
      .prepare(
        `SELECT AVG(value) AS avgValue, MAX(reference_period) AS refPeriod, MIN(is_placeholder) AS allPlaceholder
         FROM observations
         WHERE indicator_id = ? AND district_lgd_code IS NULL
           AND reference_period = (
             SELECT MAX(reference_period) FROM observations WHERE indicator_id = ? AND district_lgd_code IS NULL
           )`
      )
      .get(indicatorId, indicatorId) as { avgValue: number | null; refPeriod: string | null; allPlaceholder: number | null };

    const stateValues = ctx.stateLgdCodes.length
      ? (db
          .prepare(
            `SELECT s.state_name AS stateName, o.value AS value
             FROM observations o JOIN states s ON s.state_lgd_code = o.state_lgd_code
             WHERE o.indicator_id = ? AND o.district_lgd_code IS NULL AND o.state_lgd_code IN (${ctx.stateLgdCodes.map(() => '?').join(',')})
               AND o.reference_period = (
                 SELECT MAX(reference_period) FROM observations WHERE indicator_id = ? AND district_lgd_code IS NULL
               )`
          )
          .all(indicatorId, ...ctx.stateLgdCodes, indicatorId) as { stateName: string; value: number }[])
      : [];

    return {
      indicatorId,
      indicatorName: ind?.indicator_name ?? indicatorId,
      unit: ind?.unit ?? '',
      nationalAverage: agg.avgValue !== null ? Math.round(agg.avgValue * 10) / 10 : null,
      referencePeriod: agg.refPeriod,
      isPlaceholder: agg.allPlaceholder !== 1,
      stateValues,
    };
  });
}

function buildSystemPrompt(ctx: InsightsFilterContext, snapshots: IndicatorSnapshot[]): string {
  const snapshotText = snapshots.length
    ? snapshots
        .map((s) => {
          const stateText = s.stateValues.length
            ? ' · ' + s.stateValues.map((sv) => `${sv.stateName}: ${sv.value} ${s.unit}`).join(', ')
            : '';
          return `- ${s.indicatorName}: India avg ${s.nationalAverage ?? 'unknown'} ${s.unit} (${s.referencePeriod ?? 'unknown period'}${s.isPlaceholder ? ', PLACEHOLDER demo data' : ''})${stateText}`;
        })
        .join('\n')
    : 'No indicators currently selected on the page.';

  return `You are an insights assistant embedded in "Landscape Intelligence," a Bridgespan India development-indicators platform. Ground every answer in the data below — it reflects exactly what the consultant currently has on screen (their domain, indicator, state, and time-period filters).

Domain in focus: ${ctx.domain ?? 'All domains'}
Selected time periods: ${ctx.periods.length ? ctx.periods.join(', ') : 'all available'}

Current on-screen data:
${snapshotText}

Rules:
1. Answer using only the figures given above, or general/contextual knowledge you make clearly distinct from platform data.
2. Never state a PLACEHOLDER figure as if it were a real, sourced number — always flag it as placeholder demo data when referencing it.
3. The figures above are a single latest-period snapshot — do not claim a trend, rate of change, or CAGR beyond what's explicitly given to you.
4. Keep responses concise and consulting-toned.`;
}

export async function callInsightsChat(ctx: InsightsFilterContext, messages: GdpChatMessage[]): Promise<string> {
  const snapshots = getSnapshotForSelection(ctx);
  const systemPrompt = buildSystemPrompt(ctx, snapshots);
  return chatCompletion(systemPrompt, messages);
}
