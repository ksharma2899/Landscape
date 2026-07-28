import type { CoverageInfo } from '@landscape/shared';
import { Badge } from '../common/Badge';

/**
 * Never renders a misleading coverage-% for state-only indicators — those
 * have no district denominator to speak of, so they get an explicit label
 * instead (requirement 1: don't hide the gap silently, but don't imply a
 * coverage number that doesn't mean anything either).
 */
export function CoverageBadge({ coverage }: { coverage: CoverageInfo | undefined }) {
  if (!coverage) return null;

  if (coverage.scope === 'state_only') {
    return <Badge tone="muted">State-level only — no district breakdown available</Badge>;
  }

  const tone = coverage.coveragePct !== null && coverage.coveragePct >= 80 ? 'good' : 'bad';
  return (
    <Badge tone={tone}>
      {coverage.districtsWithData}/{coverage.districtsTotal} districts · {coverage.coveragePct ?? '—'}% coverage
    </Badge>
  );
}
