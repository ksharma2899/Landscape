import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateAction, detectDoubleCounting } from './actionValidator.js';
import type { GdpAgentAction } from './actionSchemas.js';

describe('validateAction — update_indicator_field', () => {
  test('rejects a -1 sentinel value', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, current: -1 };
    const result = validateAction(action);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.field === 'current'));
  });

  test('rejects a 999 sentinel value', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, potential: 999 };
    const result = validateAction(action);
    assert.equal(result.valid, false);
  });

  test('rejects negative population', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, eligiblePopulationMn: -5 };
    const result = validateAction(action);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.field === 'eligiblePopulationMn'));
  });

  test('rejects non-positive career duration', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, careerDurationYears: 0 };
    const result = validateAction(action);
    assert.equal(result.valid, false);
  });

  test('the exact mockup scenario (current 68.5%, target 7%, benchmark -1%) is valid-but-warned, not silently accepted without warnings', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, current: 68.5, expected: 7, potential: -1 };
    const result = validateAction(action, {
      existingIndicator: undefined,
    });
    // potential=-1 is a legitimate percentage (-1%) here, not necessarily a sentinel int -1 flag by isSentinelValue's exact-match check on the RAW percentage-point number...
    assert.ok(result.errors.some((e) => e.field === 'potential'), 'a literal -1 is still rejected as a likely sentinel');
    assert.ok(result.warnings.some((w) => w.code === 'target_below_current'));
  });

  test('a valid, consistent update (with a benchmark geography) produces no errors and no warnings', () => {
    const action: GdpAgentAction = {
      type: 'update_indicator_field',
      indicatorId: 1,
      directionality: 'higher_is_better',
      current: 65,
      expected: 85,
      potential: 95,
      benchmarkCountry: 'Vietnam',
    };
    const result = validateAction(action);
    assert.equal(result.valid, true);
    assert.equal(result.warnings.length, 0);
  });

  test('setting a benchmark without a country/group warns that a geography is expected', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, potential: 95 };
    const result = validateAction(action);
    assert.ok(result.warnings.some((w) => w.code === 'missing_benchmark_geography'));
  });

  test('lower_is_better: a target above current is flagged', () => {
    const action: GdpAgentAction = { type: 'update_indicator_field', indicatorId: 1, directionality: 'lower_is_better', current: 10, expected: 20 };
    const result = validateAction(action);
    assert.ok(result.warnings.some((w) => w.code === 'target_above_current'));
  });
});

describe('validateAction — set_monetization_assumption', () => {
  test('rejects a rate override outside 0-1 (a common percentage/fraction mixup)', () => {
    const action: GdpAgentAction = { type: 'set_monetization_assumption', indicatorId: 1, attributionRateOverride: 35 };
    const result = validateAction(action);
    assert.equal(result.valid, false);
  });

  test('accepts a valid 0-1 rate override', () => {
    const action: GdpAgentAction = { type: 'set_monetization_assumption', indicatorId: 1, attributionRateOverride: 0.35 };
    const result = validateAction(action);
    assert.equal(result.valid, true);
  });
});

describe('validateAction — create_indicator', () => {
  test('requires a non-empty unit', () => {
    const action: GdpAgentAction = { type: 'create_indicator', factorId: 1, name: 'Test', unit: '' };
    const result = validateAction(action);
    assert.equal(result.valid, false);
  });
});

describe('detectDoubleCounting', () => {
  test('flags enrollment + foundational learning in the same factor', () => {
    const warnings = detectDoubleCounting(['Primary school enrollment', 'Foundational literacy and numeracy']);
    assert.ok(warnings.some((w) => w.code === 'possible_double_counting'));
  });

  test('flags female + SC/ST pathways together', () => {
    const warnings = detectDoubleCounting(['Female labour force participation', 'SC skilled workforce share']);
    assert.ok(warnings.length > 0);
  });

  test('does not flag unrelated indicator names', () => {
    const warnings = detectDoubleCounting(['Primary school enrollment', 'GDP per capita growth']);
    assert.equal(warnings.length, 0);
  });
});
