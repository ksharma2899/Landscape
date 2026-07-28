import type { ResolvedScope } from '@landscape/shared';
import { Badge } from '../common/Badge';

const LABELS: Record<ResolvedScope, string> = {
  district: 'District + state',
  rural_district: 'Rural-district + state',
  state_only: 'State-level only',
};

const TONES: Record<ResolvedScope, 'navy' | 'teal' | 'muted'> = {
  district: 'teal',
  rural_district: 'navy',
  state_only: 'muted',
};

export function GeographyScopeBadge({ scope }: { scope: ResolvedScope }) {
  return <Badge tone={TONES[scope]}>{LABELS[scope]}</Badge>;
}
