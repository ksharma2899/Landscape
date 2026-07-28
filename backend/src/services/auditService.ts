import type { Domain, GdpIndicator, GdpMacroSettings } from '@landscape/shared';
import { computeGrandTotal, indicatorValue } from '@landscape/shared';
import * as gdpFactorsService from './gdpFactorsService.js';
import { detectDoubleCounting } from './actionValidator.js';
import { getRecentProviderCalls } from './providerRouter.js';

/** Bump whenever the deterministic formula shape changes — lets an audit response be traced back to exactly which arithmetic produced it. */
export const CALC_ENGINE_VERSION = '2026.07-education-gdp-v1';

export interface IssueAreaAudit {
  domain: Domain;
  modelStatus: 'pass' | 'warnings' | 'fail';
  calculatedAt: string;
  calcEngineVersion: string;
  macroAssumptionsUsed: GdpMacroSettings;
  factors: {
    factorId: number;
    name: string;
    includedIndicators: { id: number; name: string; monetizedValueBn: number; lifetimePvBn: number | null }[];
    excludedIndicators: { id: number; name: string; reason: string }[];
    doubleCountingWarnings: { code: string; message: string }[];
  }[];
  validationFailures: { indicatorId: number; indicatorName: string; code: string; message: string }[];
  researchCompleteness: { totalIndicators: number; finalizedIndicators: number; monetizedIndicators: number; unresearchedFields: number };
  sourceCoverage: { fieldsWithSource: number; fieldsWithoutSource: number };
  providerCallsMade: ReturnType<typeof getRecentProviderCalls>;
  totalAnnualGdpUpliftBn: number;
  totalLifetimePresentValueBn: number;
}

/** Why an indicator's value isn't counted toward the total — never "$0", always a stated reason. */
function excludedReason(ind: GdpIndicator): string | null {
  if (ind.monetizedValue !== null) return null;
  if (ind.current.value === null) return 'current value not researched/entered';
  if (ind.expected.value === null) return 'expected/target value not researched/entered';
  if (ind.eligiblePopulation.value === null) return 'eligible population not researched/entered';
  return 'incomplete inputs';
}

export function buildIssueAreaAudit(domain: Domain): IssueAreaAudit {
  const factors = gdpFactorsService.listFactors(domain);
  const macro = gdpFactorsService.getMacroSettings();

  let fieldsWithSource = 0;
  let fieldsWithoutSource = 0;
  let unresearchedFields = 0;
  let finalizedIndicators = 0;
  let monetizedIndicators = 0;
  let totalIndicators = 0;
  const validationFailures: IssueAreaAudit['validationFailures'] = [];

  const factorAudits = factors.map((f) => {
    const includedIndicators: IssueAreaAudit['factors'][number]['includedIndicators'] = [];
    const excludedIndicators: IssueAreaAudit['factors'][number]['excludedIndicators'] = [];

    f.indicators.forEach((ind) => {
      totalIndicators += 1;
      if (ind.finalized) finalizedIndicators += 1;
      if (ind.monetizedValue !== null) monetizedIndicators += 1;

      [ind.current, ind.expected, ind.potential, ind.eligiblePopulation].forEach((pv) => {
        if (pv.value === null) unresearchedFields += 1;
        else if (pv.status === 'ai_researched') {
          if (pv.sourceUrl) fieldsWithSource += 1;
          else fieldsWithoutSource += 1;
        }
      });

      ind.warnings.forEach((w) => validationFailures.push({ indicatorId: ind.id, indicatorName: ind.name, code: w.code, message: w.message }));

      const reason = excludedReason(ind);
      if (reason) {
        excludedIndicators.push({ id: ind.id, name: ind.name, reason });
      } else {
        includedIndicators.push({ id: ind.id, name: ind.name, monetizedValueBn: indicatorValue(ind), lifetimePvBn: ind.lifetimePresentValue });
      }
    });

    return {
      factorId: f.id,
      name: f.name,
      includedIndicators,
      excludedIndicators,
      doubleCountingWarnings: detectDoubleCounting(f.indicators.map((i) => i.name)),
    };
  });

  const totalAnnualGdpUpliftBn = computeGrandTotal(factors);
  const totalLifetimePresentValueBn = factors.reduce((sum, f) => sum + f.indicators.reduce((s, i) => s + (i.lifetimePresentValue ?? 0), 0), 0);

  const hasHardFailure = validationFailures.some((v) => v.code === 'percent_negative' || v.code === 'percent_extreme');
  const hasWarnings = validationFailures.length > 0 || factorAudits.some((f) => f.doubleCountingWarnings.length > 0);
  const modelStatus: IssueAreaAudit['modelStatus'] = hasHardFailure ? 'fail' : hasWarnings ? 'warnings' : 'pass';

  return {
    domain,
    modelStatus,
    calculatedAt: new Date().toISOString(),
    calcEngineVersion: CALC_ENGINE_VERSION,
    macroAssumptionsUsed: macro,
    factors: factorAudits,
    validationFailures,
    researchCompleteness: { totalIndicators, finalizedIndicators, monetizedIndicators, unresearchedFields },
    sourceCoverage: { fieldsWithSource, fieldsWithoutSource },
    providerCallsMade: getRecentProviderCalls(50),
    totalAnnualGdpUpliftBn,
    totalLifetimePresentValueBn,
  };
}
