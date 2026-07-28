import type { Indicator } from '@landscape/shared';
import { useObservations } from '../../api/useObservations';
import { useDistricts } from '../../api/useGeography';
import { latestPerEntity } from '../../lib/observations';
import { formatIndianScale } from '../../lib/format';
import { computeCagrPct } from '../charts/TrendLineChart';

const IMPACT_BASIS: Record<string, 'population0To6' | 'populationTotal'> = {
  stunting: 'population0To6',
  wasting: 'population0To6',
  child_anaemia: 'population0To6',
  improved_sanitation: 'populationTotal',
  clean_cooking_fuel: 'populationTotal',
  electricity_access: 'populationTotal',
};

interface Card {
  key: string;
  title: string;
  body: string;
}

/**
 * 5 computed (not LLM-generated) insight cards, recalculated on every
 * filter change. Every number here comes from data already fetched
 * elsewhere on the page — deliberately deterministic so "auto-generated
 * for current view" never invents anything. A card is simply omitted
 * (not faked) when the current selection doesn't have enough data to
 * support it — e.g. no state selected, or the indicator has no defensible
 * population base or only one reference period.
 */
export function InsightCards({
  mapIndicator,
  mapValues,
  selectedStates,
  stateNameByCode,
}: {
  mapIndicator?: Indicator;
  mapValues: { stateLgdCode: string; stateName: string; value: number }[];
  selectedStates: string[];
  stateNameByCode: Map<string, string>;
}) {
  const primaryState = selectedStates[0];
  const indicatorId = mapIndicator?.indicatorId ?? '';
  const unit = mapIndicator?.unit ?? '';
  const impactField = IMPACT_BASIS[indicatorId];

  const { data: nationalObs } = useObservations({ indicatorId });
  const { data: stateObs } = useObservations({ indicatorId, stateLgdCode: primaryState });
  const { data: districts } = useDistricts(primaryState);

  if (!mapIndicator || !mapValues.length) return null;

  const nationalAvg = mapValues.reduce((a, v) => a + v.value, 0) / mapValues.length;
  const districtByCode = new Map((districts ?? []).map((d) => [d.districtLgdCode, d]));
  const districtRows = primaryState
    ? latestPerEntity((stateObs ?? []).filter((o) => o.districtLgdCode !== null))
    : [];
  const stateName = primaryState ? stateNameByCode.get(primaryState) ?? primaryState : undefined;

  const cards: Card[] = [];

  // 1. Deepest need — largest gap from the average, at whichever
  // granularity is currently in view (district if a state is selected, else state).
  if (primaryState && districtRows.length) {
    const districtAvg = districtRows.reduce((a, o) => a + o.value, 0) / districtRows.length;
    const extremum = [...districtRows].sort((a, b) => Math.abs(b.value - districtAvg) - Math.abs(a.value - districtAvg))[0];
    cards.push({
      key: 'deepest-need',
      title: `Deepest need: ${extremum.sourceDistrictName ?? extremum.districtLgdCode}`,
      body: `${extremum.value} ${unit}, vs ${stateName}'s own average of ${districtAvg.toFixed(1)} ${unit} across its districts.`,
    });
  } else {
    const extremum = [...mapValues].sort((a, b) => Math.abs(b.value - nationalAvg) - Math.abs(a.value - nationalAvg))[0];
    cards.push({
      key: 'deepest-need',
      title: `Deepest need: ${extremum.stateName}`,
      body: `${extremum.value} ${unit}, vs the national average of ${nationalAvg.toFixed(1)} ${unit}.`,
    });
  }

  // 2. Concentration — top-5 districts' share of total impacted headcount.
  if (primaryState && impactField && districtRows.length >= 5) {
    const withHeadcount = districtRows.map((o) => ({
      value: o.value,
      headcount: (o.value / 100) * (o.districtLgdCode ? districtByCode.get(o.districtLgdCode)?.[impactField] ?? 0 : 0),
    }));
    const totalHeadcount = withHeadcount.reduce((a, r) => a + r.headcount, 0);
    if (totalHeadcount > 0) {
      const top5 = [...withHeadcount].sort((a, b) => b.headcount - a.headcount).slice(0, 5);
      const top5Share = (top5.reduce((a, r) => a + r.headcount, 0) / totalHeadcount) * 100;
      cards.push({
        key: 'concentration',
        title: 'Burden is concentrated',
        body: `The top 5 districts in ${stateName} hold ${top5Share.toFixed(0)}% of the ${formatIndianScale(totalHeadcount)} people affected.`,
      });
    }
  }

  // 3. Watch — fastest/slowest CAGR among selected states, only when the
  // indicator actually has 2+ periods (real NFHS-4/5 comparison data).
  if (selectedStates.length >= 2) {
    const cagrByState = selectedStates
      .map((code) => {
        const points = (nationalObs ?? [])
          .filter((o) => o.districtLgdCode === null && o.stateLgdCode === code)
          .map((o) => ({ period: o.referencePeriod, value: o.value }));
        return { code, name: stateNameByCode.get(code) ?? code, cagr: computeCagrPct(points) };
      })
      .filter((s): s is { code: string; name: string; cagr: number } => s.cagr !== null);
    if (cagrByState.length >= 2) {
      const fastest = [...cagrByState].sort((a, b) => b.cagr - a.cagr)[0];
      const slowest = [...cagrByState].sort((a, b) => a.cagr - b.cagr)[0];
      cards.push({
        key: 'watch',
        title: `Watch: ${fastest.name} vs ${slowest.name}`,
        body: `${fastest.name} is moving fastest (${fastest.cagr.toFixed(1)}%/yr); ${slowest.name} is moving slowest (${slowest.cagr.toFixed(1)}%/yr) among the selected states.`,
      });
    }
  }

  // 4. Scale vs depth divergence — do the two rankings agree on district #1?
  if (primaryState && impactField && districtRows.length) {
    const byHeadcount = [...districtRows].sort((a, b) => {
      const ha = (a.value / 100) * (a.districtLgdCode ? districtByCode.get(a.districtLgdCode)?.[impactField] ?? 0 : 0);
      const hb = (b.value / 100) * (b.districtLgdCode ? districtByCode.get(b.districtLgdCode)?.[impactField] ?? 0 : 0);
      return hb - ha;
    })[0];
    const byRate = [...districtRows].sort((a, b) => b.value - a.value)[0];
    const sameDistrict = byHeadcount.districtLgdCode === byRate.districtLgdCode;
    cards.push({
      key: 'divergence',
      title: sameDistrict ? 'Scale and depth agree' : 'Scale vs. depth diverge',
      body: sameDistrict
        ? `${byRate.sourceDistrictName} tops both the affected-population ranking and the raw-rate ranking in ${stateName}.`
        : `${byHeadcount.sourceDistrictName} has the largest affected population, but ${byRate.sourceDistrictName} has the highest rate — two different districts top each list in ${stateName}.`,
    });
  }

  // 5. Data caveat — always shown: what's real vs. placeholder, and which periods are in play.
  const relevantObs = primaryState ? stateObs ?? [] : mapValues.length ? nationalObs ?? [] : [];
  const anyPlaceholder = relevantObs.some((o) => o.isPlaceholder);
  const periods = [...new Set(relevantObs.map((o) => o.referencePeriod))];
  cards.push({
    key: 'caveat',
    title: 'Data caveat',
    body:
      periods.length > 1
        ? `This view compares ${periods.join(' and ')} — real survey waves, not projected.${anyPlaceholder ? ' Some values shown are placeholder demo data, flagged in the table view.' : ''}`
        : `This view reflects a single reference period (${periods[0] ?? mapIndicator.sourceKey}).${anyPlaceholder ? ' Some values shown are placeholder demo data, flagged in the table view.' : ' All values are real, sourced data.'}`,
  });

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Top {cards.length} insights · auto-generated for current view</p>
      {cards.map((c, i) => (
        <div key={c.key} className="rounded-md border border-slate-border bg-[#F7FAFB] p-2.5">
          <p className="text-xs font-semibold text-navy">
            {String(i + 1).padStart(2, '0')} {c.title}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-text">{c.body}</p>
        </div>
      ))}
    </div>
  );
}
