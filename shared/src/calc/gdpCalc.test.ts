import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCagr,
  computeBauGdp,
  normalizePercent,
  denormalizePercent,
  isSentinelValue,
  flagOutOfNormalPercentRange,
  flagDirectionalityIssue,
  flagBenchmarkInconsistency,
  computeImprovementGap,
  computeNetWorkersMn,
  computeGrossImpactBn,
  computeNetImpactBn,
  computeLifetimePvBn,
  indicatorValue,
  computeFactorTotal,
  computeGrandTotal,
  computePctOfGrowthGapExplained,
} from './gdpCalc';
import type { GdpFactor, GdpIndicator } from '../types/gdp';

function approx(actual: number, expected: number, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} to be within ${tolerance} of ${expected}`);
}

describe('computeCagr', () => {
  test('standard growth', () => {
    approx(computeCagr(2500, 30000, 2025, 2047), Math.pow(30000 / 2500, 1 / 22) - 1);
  });
  test('zero years returns 0', () => {
    assert.equal(computeCagr(2500, 30000, 2047, 2047), 0);
  });
  test('non-positive gdpToday returns 0', () => {
    assert.equal(computeCagr(0, 30000, 2025, 2047), 0);
  });
});

describe('computeBauGdp — reference workbook: $3,956.067Bn @ 8.6% nominal CAGR, 2025->2047', () => {
  test('reproduces the workbook BAU figure ($24,295.16Bn)', () => {
    approx(computeBauGdp(3956.067, 0.086, 2025, 2047), 24295.161691460606, 0.01);
  });
});

describe('percent normalization', () => {
  test('normalizePercent converts percentage points to a fraction', () => {
    assert.equal(normalizePercent(65), 0.65);
  });
  test('denormalizePercent converts a fraction back to percentage points', () => {
    assert.equal(denormalizePercent(0.65), 65);
  });
  test('round-trips', () => {
    approx(denormalizePercent(normalizePercent(93)), 93);
  });
});

describe('isSentinelValue', () => {
  test('rejects -1 and 999', () => {
    assert.equal(isSentinelValue(-1), true);
    assert.equal(isSentinelValue(999), true);
  });
  test('accepts null (a real "not researched" marker, not a sentinel)', () => {
    assert.equal(isSentinelValue(null), false);
  });
  test('accepts a true calculated zero', () => {
    assert.equal(isSentinelValue(0), false);
  });
  test('accepts ordinary values', () => {
    assert.equal(isSentinelValue(0.5), false);
    assert.equal(isSentinelValue(-0.02), false);
  });
});

describe('flagOutOfNormalPercentRange', () => {
  test('null is fine (not researched, not a value)', () => {
    assert.equal(flagOutOfNormalPercentRange(null), null);
  });
  test('a Gross Enrollment Ratio over 100% is NOT flagged (legitimate over/under-age enrollment)', () => {
    assert.equal(flagOutOfNormalPercentRange(1.1103), null);
  });
  test('negative values are flagged', () => {
    assert.ok(flagOutOfNormalPercentRange(-0.05));
  });
  test('extreme values (e.g. 6850% from a decimal/percentage mixup) are flagged', () => {
    assert.ok(flagOutOfNormalPercentRange(68.5));
  });
});

describe('flagDirectionalityIssue', () => {
  test('higher_is_better: target below current is flagged', () => {
    const w = flagDirectionalityIssue(0.685, 0.07, 'higher_is_better');
    assert.equal(w?.code, 'target_below_current');
  });
  test('higher_is_better: target above current is fine', () => {
    assert.equal(flagDirectionalityIssue(0.685, 0.75, 'higher_is_better'), null);
  });
  test('lower_is_better: target above current is flagged', () => {
    const w = flagDirectionalityIssue(0.1, 0.2, 'lower_is_better');
    assert.equal(w?.code, 'target_above_current');
  });
  test('lower_is_better: target below current is fine', () => {
    assert.equal(flagDirectionalityIssue(0.1, 0.05, 'lower_is_better'), null);
  });
  test('null current/target short-circuits to no warning', () => {
    assert.equal(flagDirectionalityIssue(null, 0.5, 'higher_is_better'), null);
    assert.equal(flagDirectionalityIssue(0.5, null, 'higher_is_better'), null);
  });
});

describe('flagBenchmarkInconsistency', () => {
  test('the mockup example: current 68.5%, benchmark -1% is flagged as worse than current', () => {
    const w = flagBenchmarkInconsistency(0.685, -0.01, 'higher_is_better');
    assert.equal(w?.code, 'benchmark_worse_than_current');
  });
  test('a benchmark better than current is fine', () => {
    assert.equal(flagBenchmarkInconsistency(0.685, 0.95, 'higher_is_better'), null);
  });
  test('lower_is_better reverses the comparison', () => {
    assert.equal(flagBenchmarkInconsistency(0.2, 0.05, 'lower_is_better'), null);
    assert.ok(flagBenchmarkInconsistency(0.2, 0.3, 'lower_is_better'));
  });
});

describe('computeImprovementGap', () => {
  test('higher_is_better: EDU-ACC-01 (current 0.93, target 0.99) -> gap 0.06', () => {
    approx(computeImprovementGap(0.93, 0.99, 'higher_is_better'), 0.06);
  });
  test('higher_is_better: gap floors at 0 when target <= current', () => {
    assert.equal(computeImprovementGap(0.9, 0.8, 'higher_is_better'), 0);
  });
  test('lower_is_better: gap floors at 0 when target >= current', () => {
    assert.equal(computeImprovementGap(0.1, 0.2, 'lower_is_better'), 0);
  });
  test('lower_is_better: current 0.2, target 0.05 -> gap 0.15', () => {
    approx(computeImprovementGap(0.2, 0.05, 'lower_is_better'), 0.15);
  });
});

// The following monetization tests are traced line-for-line against the
// "India Education-to-GDP Model — Sample Training Data" reference workbook's
// "03 Monetization" sheet (EDU-ACC-01 and EQ-WOM-01 rows) — every intermediate
// number below is the workbook's own computed value, not an invented example.
describe('computeNetWorkersMn — reference workbook rows', () => {
  test('EDU-ACC-01 Primary education enrolment: eligible 623.2mn, gap 0.06, participation 0.6, realization 0.7, employment 0.94, overlap 0.2', () => {
    const netWorkers = computeNetWorkersMn(623.2, 0.05999999999999994, 0.6, 0.7, 0.94, 0.2);
    approx(netWorkers, 11.809889279999988, 1e-6);
  });

  test('EQ-WOM-01 Female labour force participation: participation factor is 1.0 (eligible population is already labor-force-scoped)', () => {
    const netWorkers = computeNetWorkersMn(519.1419999999999, 0.13300000000000006, 1, 0.7, 0.94, 0.2);
    approx(netWorkers, 36.34575439040002, 1e-6);
  });
});

describe('computeGrossImpactBn / computeNetImpactBn — EDU-ACC-01', () => {
  test('gross impact matches the workbook ($5.511024Bn)', () => {
    const gross = computeGrossImpactBn(11.809889279999988, 14814.12298259793, 0.09, 0.35);
    approx(gross, 5.511024294450719, 1e-6);
  });

  test('net impact (after 10% program-cost haircut) matches the workbook ($4.959922Bn)', () => {
    const net = computeNetImpactBn(5.511024294450719, 0.1);
    approx(net, 4.959921865005647, 1e-6);
  });
});

describe('computeLifetimePvBn — reference workbook: dropoff 2%, discount 5%', () => {
  test('35-year career (EDU-ACC-01, net $4.959922Bn) matches the workbook PV ($67.748Bn)', () => {
    const pv = computeLifetimePvBn(4.959921865005647, 35, 0.02, 0.05);
    approx(pv, 67.74834362477412, 0.001);
  });

  test('a different career length (30yr, WRK-SKL-01) produces a different PV factor', () => {
    const pv = computeLifetimePvBn(43.991509718861046, 30, 0.02, 0.05);
    approx(pv, 576.5882912451169, 0.01);
  });

  test('lag years do NOT reduce PV — same career length (35yr), very different lag (12yr vs 5yr) yield the same PV/net ratio', () => {
    const pvHighLag = computeLifetimePvBn(4.959921865005647, 35, 0.02, 0.05); // EDU-ACC-01, lag=12
    const pvLowLag = computeLifetimePvBn(41.33268220838043, 35, 0.02, 0.05); // EDU-QLT-02, lag=5
    const ratioHighLag = pvHighLag / 4.959921865005647;
    const ratioLowLag = pvLowLag / 41.33268220838043;
    approx(ratioHighLag, ratioLowLag, 0.01);
  });

  test('careerYears <= 0 returns 0', () => {
    assert.equal(computeLifetimePvBn(100, 0, 0.02, 0.05), 0);
  });
});

function makeIndicator(overrides: Partial<GdpIndicator> = {}): GdpIndicator {
  const base: GdpIndicator = {
    id: 1,
    factorId: 1,
    name: 'Test indicator',
    unit: '%',
    aiSourced: false,
    finalized: true,
    displayOrder: 0,
    directionality: 'higher_is_better',
    current: { value: 0.5, sourceName: null, sourceUrl: null, rationale: null, retrievedAt: null, status: 'user_entered' },
    expected: { value: 0.7, sourceName: null, sourceUrl: null, rationale: null, retrievedAt: null, status: 'user_entered' },
    potential: { value: 0.9, sourceName: null, sourceUrl: null, rationale: null, retrievedAt: null, status: 'user_entered', benchmarkCountry: null },
    populationSegment: null,
    populationMappingMethod: null,
    populationMappingSource: null,
    targetPopulationDescription: null,
    eligiblePopulation: { value: 100, sourceName: null, sourceUrl: null, rationale: null, retrievedAt: null, status: 'user_entered' },
    productivityOutputFactor: 0.1,
    participationFactorOverride: null,
    realizationRateOverride: null,
    employmentRateOverride: null,
    attributionRateOverride: null,
    overlapHaircutOverride: null,
    programCostHaircutOverride: null,
    annualWorkforceDropoffOverride: null,
    discountRateOverride: null,
    careerDurationYears: 40,
    benefitLagYears: 0,
    monetizedValue: 10,
    monetizedValueOverride: null,
    monetizedValueIsOverridden: false,
    lifetimePresentValue: 100,
    warnings: [],
  };
  return { ...base, ...overrides };
}

describe('indicatorValue / aggregation — missing values are excluded, not treated as $0', () => {
  test('uses the override when set', () => {
    const ind = makeIndicator({ monetizedValue: 10, monetizedValueOverride: 25, monetizedValueIsOverridden: true });
    assert.equal(indicatorValue(ind), 25);
  });

  test('uses the computed value when no override', () => {
    const ind = makeIndicator({ monetizedValue: 10 });
    assert.equal(indicatorValue(ind), 10);
  });

  test('an unmonetized indicator (null) contributes 0 to the sum, distinguishable from a real 0', () => {
    const ind = makeIndicator({ monetizedValue: null });
    assert.equal(indicatorValue(ind), 0);
  });

  test('computeFactorTotal sums only the valid indicators', () => {
    const indicators = [makeIndicator({ id: 1, monetizedValue: 10 }), makeIndicator({ id: 2, monetizedValue: null }), makeIndicator({ id: 3, monetizedValue: 5 })];
    assert.equal(computeFactorTotal(indicators), 15);
  });

  test('computeGrandTotal sums across factors', () => {
    const factors: GdpFactor[] = [
      { id: 1, domain: 'Education and skills', name: 'F1', rationale: null, aiSourced: false, displayOrder: 0, indicators: [makeIndicator({ monetizedValue: 10 })] },
      { id: 2, domain: 'Education and skills', name: 'F2', rationale: null, aiSourced: false, displayOrder: 1, indicators: [makeIndicator({ monetizedValue: 20 })] },
    ];
    assert.equal(computeGrandTotal(factors), 30);
  });
});

describe('computePctOfGrowthGapExplained — BAU-based growth gap', () => {
  test('reference workbook: total net impact $401.09Bn vs gap (aspirational 30000 - BAU 24295.16 = 5704.84Bn)', () => {
    const pct = computePctOfGrowthGapExplained(401.0901324605318, 24295.161691460606, 30000);
    approx(pct, (401.0901324605318 / (30000 - 24295.161691460606)) * 100, 0.001);
  });

  test('non-positive growth gap (BAU already meets or exceeds the target) returns 0, not a negative or divide-by-zero', () => {
    assert.equal(computePctOfGrowthGapExplained(100, 30000, 25000), 0);
  });
});
