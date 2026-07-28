import { Router } from 'express';
import { z } from 'zod';
import { DeepSeekNotConfiguredError } from '../services/deepseek.js';
import { OpenAiNotConfiguredError } from '../services/openai.js';
import { TinyfishNotConfiguredError } from '../services/tinyfish.js';
import * as gdpFactorsService from '../services/gdpFactorsService.js';
import { NoReasoningProviderConfiguredError } from '../services/gdpFactorsService.js';
import { buildIssueAreaAudit } from '../services/auditService.js';

const router = Router();

const DOMAINS = [
  'Health and nutrition',
  'Education and skills',
  'Gender equity',
  'Economic security and livelihoods',
  'Basic services, housing, and connectivity',
  'Demography and social inclusion',
] as const;

function handleAiError(err: unknown, res: import('express').Response, next: import('express').NextFunction) {
  if (err instanceof NoReasoningProviderConfiguredError) {
    res.status(501).json({ error: 'Neither DEEPSEEK_API_KEY nor OPENAI_API_KEY is configured — set a real key for either in .env to enable AI suggestions.' });
    return;
  }
  if (err instanceof DeepSeekNotConfiguredError) {
    res.status(501).json({ error: 'DEEPSEEK_API_KEY not configured — set a real key in .env to enable AI suggestions.' });
    return;
  }
  if (err instanceof OpenAiNotConfiguredError) {
    res.status(501).json({ error: 'OPENAI_API_KEY not configured — set a real key in .env to enable research (uses the Responses API).' });
    return;
  }
  if (err instanceof TinyfishNotConfiguredError) {
    res.status(501).json({ error: 'TINYFISH_API_KEY not configured — set a real key in .env to enable benchmark research.' });
    return;
  }
  next(err);
}

// --- Macro settings ---

router.get('/macro', (_req, res, next) => {
  try {
    res.json(gdpFactorsService.getMacroSettings());
  } catch (err) {
    next(err);
  }
});

const macroPatchBody = z.object({
  gdpToday: z.number().positive().optional(),
  gdpProjection2047: z.number().positive().optional(),
  gdpBau2047: z.number().positive().optional(),
  nominalGdpCagrAssumption: z.number().optional(),
  gdpPerCapita2047: z.number().positive().optional(),
  participationFactorDefault: z.number().min(0).max(1).optional(),
  employmentRateDefault: z.number().min(0).max(1).optional(),
  annualWorkforceDropoffDefault: z.number().min(0).max(1).optional(),
  overlapHaircutDefault: z.number().min(0).max(1).optional(),
  attributionRateDefault: z.number().min(0).max(1).optional(),
  realizationRateDefault: z.number().min(0).max(1).optional(),
  discountRateDefault: z.number().min(0).max(1).optional(),
  programCostHaircutDefault: z.number().min(0).max(1).optional(),
});

router.patch('/macro', (req, res, next) => {
  try {
    const patch = macroPatchBody.parse(req.body);
    res.json(gdpFactorsService.updateMacroSettings(patch));
  } catch (err) {
    next(err);
  }
});

router.post('/macro/research-gdp-per-capita', async (_req, res, next) => {
  try {
    res.json(await gdpFactorsService.researchGdpPerCapita2047());
  } catch (err) {
    handleAiError(err, res, next);
  }
});

router.post('/macro/research-gdp-bau', async (_req, res, next) => {
  try {
    res.json(await gdpFactorsService.researchGdpBau2047());
  } catch (err) {
    handleAiError(err, res, next);
  }
});

// --- Factors ---

const domainQuery = z.object({ domain: z.enum(DOMAINS) });

router.get('/factors', (req, res, next) => {
  try {
    const { domain } = domainQuery.parse(req.query);
    res.json(gdpFactorsService.listFactors(domain));
  } catch (err) {
    next(err);
  }
});

const createFactorBody = z.object({
  domain: z.enum(DOMAINS),
  name: z.string().min(1),
  rationale: z.string().nullable().optional(),
  aiSourced: z.boolean().optional(),
});

router.post('/factors', (req, res, next) => {
  try {
    const body = createFactorBody.parse(req.body);
    res.status(201).json(gdpFactorsService.createFactor(body.domain, body.name, body.rationale ?? null, body.aiSourced ?? false));
  } catch (err) {
    next(err);
  }
});

const updateFactorBody = z.object({ name: z.string().min(1).optional(), rationale: z.string().nullable().optional() });

router.patch('/factors/:id', (req, res, next) => {
  try {
    const patch = updateFactorBody.parse(req.body);
    gdpFactorsService.updateFactor(Number(req.params.id), patch);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.delete('/factors/:id', (req, res, next) => {
  try {
    gdpFactorsService.deleteFactor(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const suggestFactorsBody = z.object({ domain: z.enum(DOMAINS) });

router.post('/factors/suggest', async (req, res, next) => {
  try {
    const { domain } = suggestFactorsBody.parse(req.body);
    const suggestions = await gdpFactorsService.suggestFactors(domain);
    res.json({ suggestions });
  } catch (err) {
    handleAiError(err, res, next);
  }
});

// --- Indicators ---

const createIndicatorBody = z.object({ name: z.string().min(1), unit: z.string().min(1), aiSourced: z.boolean().optional() });

router.post('/factors/:id/indicators', (req, res, next) => {
  try {
    const body = createIndicatorBody.parse(req.body);
    res.status(201).json(gdpFactorsService.createIndicator(Number(req.params.id), body.name, body.unit, body.aiSourced ?? false));
  } catch (err) {
    next(err);
  }
});

const suggestIndicatorsBody = z.object({ domain: z.enum(DOMAINS), factorName: z.string().min(1) });

router.post('/factors/:id/indicators/suggest', async (req, res, next) => {
  try {
    const { domain, factorName } = suggestIndicatorsBody.parse(req.body);
    const suggestions = await gdpFactorsService.suggestIndicators(domain, factorName);
    res.json({ suggestions });
  } catch (err) {
    handleAiError(err, res, next);
  }
});

const benchmarkPatch = z.object({
  value: z.number().nullable().optional(),
  sourceName: z.string().nullable().optional(),
  sourceUrl: z.string().nullable().optional(),
  rationale: z.string().nullable().optional(),
  benchmarkCountry: z.string().nullable().optional(),
});

const researchedFieldPatch = z.object({
  value: z.number().nullable().optional(),
  sourceName: z.string().nullable().optional(),
  sourceUrl: z.string().nullable().optional(),
  rationale: z.string().nullable().optional(),
});

const updateIndicatorBody = z.object({
  name: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  finalized: z.boolean().optional(),
  directionality: z.enum(['higher_is_better', 'lower_is_better']).optional(),
  current: benchmarkPatch.optional(),
  expected: benchmarkPatch.optional(),
  potential: benchmarkPatch.optional(),
  populationSegment: z.string().nullable().optional(),
  populationMappingMethod: z.string().nullable().optional(),
  populationMappingSource: z.string().nullable().optional(),
  targetPopulationDescription: z.string().nullable().optional(),
  eligiblePopulation: researchedFieldPatch.optional(),
  productivityOutputFactor: z.number().optional(),
  participationFactorOverride: z.number().min(0).max(1).nullable().optional(),
  realizationRateOverride: z.number().min(0).max(1).nullable().optional(),
  employmentRateOverride: z.number().min(0).max(1).nullable().optional(),
  attributionRateOverride: z.number().min(0).max(1).nullable().optional(),
  overlapHaircutOverride: z.number().min(0).max(1).nullable().optional(),
  programCostHaircutOverride: z.number().min(0).max(1).nullable().optional(),
  annualWorkforceDropoffOverride: z.number().min(0).max(1).nullable().optional(),
  discountRateOverride: z.number().min(0).max(1).nullable().optional(),
  careerDurationYears: z.number().positive().optional(),
  benefitLagYears: z.number().min(0).optional(),
  monetizedValueOverride: z.number().nullable().optional(),
  monetizedValueIsOverridden: z.boolean().optional(),
});

router.patch('/indicators/:id', (req, res, next) => {
  try {
    const patch = updateIndicatorBody.parse(req.body);
    res.json(gdpFactorsService.updateIndicator(Number(req.params.id), patch));
  } catch (err) {
    next(err);
  }
});

router.delete('/indicators/:id', (req, res, next) => {
  try {
    gdpFactorsService.deleteIndicator(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const finalizeBody = z.object({ domain: z.enum(DOMAINS), indicatorIds: z.array(z.number()).min(1) });

router.post('/indicators/finalize', async (req, res, next) => {
  try {
    const { domain, indicatorIds } = finalizeBody.parse(req.body);
    const result = await gdpFactorsService.finalizeIndicators(domain, indicatorIds);
    res.json(result);
  } catch (err) {
    handleAiError(err, res, next);
  }
});

router.post('/indicators/:id/research-population', async (req, res, next) => {
  try {
    const indicator = await gdpFactorsService.researchIndicatorPopulation(Number(req.params.id));
    res.json(indicator);
  } catch (err) {
    handleAiError(err, res, next);
  }
});

// --- Audit ---

router.get('/audit', (req, res, next) => {
  try {
    const { domain } = domainQuery.parse(req.query);
    res.json(buildIssueAreaAudit(domain));
  } catch (err) {
    next(err);
  }
});

// --- Narrative ---

const narrativeBody = z.object({ domain: z.enum(DOMAINS), factorName: z.string().nullable().optional() });

router.post('/narrative', async (req, res, next) => {
  try {
    const { domain, factorName } = narrativeBody.parse(req.body);
    const narrative = await gdpFactorsService.generateNarrative(domain, factorName ?? null);
    res.json({ narrative });
  } catch (err) {
    handleAiError(err, res, next);
  }
});

export default router;
