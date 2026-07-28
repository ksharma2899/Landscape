import { useEffect, useState } from 'react';
import { ComposableMap, Geographies, Geography, type ProjectionFunction } from 'react-simple-maps';
import { geoMercator, type GeoProjection } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import { ramp } from '../../theme/colorRamp';

export interface DistrictChoroplethValue {
  districtLgdCode: string;
  districtName: string;
  value: number;
}

const WIDTH = 520;
const HEIGHT = 480;

function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Real district-boundary choropleth for one state — vendored topojson under
 * public/geo/districts/{stateAbbr}.json (from udit-001/india-maps-data,
 * the same source as the state-level map), joined to our own district
 * codes via each feature's `dt_code` property, which is normally the same
 * Census 2011 district code our own district_lgd_code ("{abbr}-{code}") is
 * built from. Falls back to a normalized-name match for the rare state
 * (verified: Mizoram) where this source's own numbering scheme diverges
 * from Census 2011's despite identical district names.
 *
 * Each state's geometry has a wildly different extent, so unlike the fixed
 * center/scale used for the all-India map, the projection is fitted to
 * this state's own bounds once its topology loads.
 */
export function DistrictChoropleth({
  stateAbbr,
  values,
  selectedDistrictLgdCodes,
  onSelectDistrict,
}: {
  stateAbbr: string;
  values: DistrictChoroplethValue[];
  selectedDistrictLgdCodes: string[];
  onSelectDistrict: (districtLgdCode: string) => void;
}) {
  const geoUrl = `/geo/districts/${stateAbbr}.json`;
  const [projection, setProjection] = useState<GeoProjection | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setProjection(null);
    setLoadError(false);
    fetch(geoUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.json();
      })
      .then((topology: Topology) => {
        if (cancelled) return;
        const objectKey = Object.keys(topology.objects)[0];
        const fc = feature(topology, topology.objects[objectKey]);
        const proj = geoMercator().fitSize([WIDTH, HEIGHT], fc as never);
        setProjection(() => proj);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [geoUrl]);

  const byCode = new Map(values.map((v) => [v.districtLgdCode, v]));
  // Fallback for the rare state where this boundary source's own district
  // numbering doesn't match Census 2011's (verified: Mizoram's dt_codes are
  // a completely different scheme, though the names line up 1:1).
  const byName = new Map(values.map((v) => [normalizeName(v.districtName), v]));
  const selectedSet = new Set(selectedDistrictLgdCodes);
  const nums = values.map((v) => v.value);
  const min = Math.min(...nums);
  const max = Math.max(...nums);

  if (loadError) {
    return <p className="rounded-md border border-slate-border bg-[#F7FAFB] p-4 text-sm text-slate-muted">District boundary data not available for this state.</p>;
  }
  if (!projection) {
    return <div className="flex h-64 items-center justify-center text-xs text-slate-faint">Loading district boundaries…</div>;
  }

  return (
    <div>
      {/* react-simple-maps' published type says `projection` takes a
          (width, height, config) => GeoProjection factory, but its actual
          source (verified: makeProjection in dist/index.js) just checks
          typeof projection === 'function' and uses the value as-is, never
          calling it — a d3 projection already satisfies that (it's callable
          with a lone coordinate), so pass it straight through. */}
      <ComposableMap
        projection={projection as unknown as ProjectionFunction}
        width={WIDTH}
        height={HEIGHT}
        style={{ width: '100%', height: 'auto' }}
      >
        <Geographies geography={geoUrl}>
          {({ geographies }) =>
            geographies.map((geo) => {
              const dtCode = geo.properties.dt_code as string | undefined;
              // Some states' dt_code is zero-padded ("009"), others aren't
              // ("467") — normalize through parseInt so both match our own
              // district_lgd_code, which is always the plain census number.
              const codeGuess = dtCode ? `${stateAbbr}-${parseInt(dtCode, 10)}` : null;
              const entry = (codeGuess ? byCode.get(codeGuess) : undefined) ?? byName.get(normalizeName(geo.properties.district ?? ''));
              const code = entry?.districtLgdCode ?? null;
              const isSelected = code !== null && selectedSet.has(code);
              const t = entry && max > min ? (entry.value - min) / (max - min) : null;
              const rampFill = t !== null ? ramp(t) : '#EEF3F6';
              const fill = isSelected ? '#17A2AE' : rampFill;

              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  onClick={() => code && onSelectDistrict(code)}
                  style={{
                    default: {
                      fill,
                      stroke: isSelected ? '#E4783C' : 'rgba(10,46,76,0.35)',
                      strokeWidth: isSelected ? 1.6 : 0.5,
                      outline: 'none',
                      cursor: code ? 'pointer' : 'default',
                    },
                    hover: {
                      fill: isSelected ? '#128d98' : t !== null ? ramp(Math.min(1, t + 0.08)) : '#EEF3F6',
                      stroke: '#0A2E4C',
                      strokeWidth: 1,
                      outline: 'none',
                    },
                    pressed: { fill, outline: 'none' },
                  }}
                >
                  <title>{entry ? `${entry.districtName} · ${entry.value}` : `${geo.properties.district ?? 'Unknown'} · no data`}</title>
                </Geography>
              );
            })
          }
        </Geographies>
      </ComposableMap>
      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-muted">
        <span>Lower · {min.toFixed(1)}</span>
        <div className="h-2 w-32 rounded-full" style={{ background: 'linear-gradient(90deg, #D6ECEB, #177C87, #082E48)' }} />
        <span>{max.toFixed(1)} · higher</span>
      </div>
    </div>
  );
}
