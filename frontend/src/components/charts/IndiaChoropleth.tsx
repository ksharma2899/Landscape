import { ComposableMap, Geographies, Geography } from 'react-simple-maps';
import { TOPOJSON_NAME_TO_STATE_ABBR } from './indiaGrid';
import { ramp } from '../../theme/colorRamp';

export interface ChoroplethValue {
  stateLgdCode: string;
  stateName: string;
  value: number;
}

const GEO_URL = '/geo/india-states.topo.json';

export function IndiaChoropleth({
  values,
  selectedStateLgdCodes,
  onSelectState,
}: {
  values: ChoroplethValue[];
  selectedStateLgdCodes: string[];
  onSelectState: (stateLgdCode: string) => void;
}) {
  const byCode = new Map(values.map((v) => [v.stateLgdCode, v]));
  const selectedSet = new Set(selectedStateLgdCodes);
  const nums = values.map((v) => v.value);
  const min = Math.min(...nums);
  const max = Math.max(...nums);

  return (
    <div>
      <ComposableMap projection="geoMercator" projectionConfig={{ center: [82.8, 22.5], scale: 1000 }} width={620} height={620} style={{ width: '100%', height: 'auto' }}>
        <Geographies geography={GEO_URL}>
          {({ geographies }) =>
            geographies.map((geo) => {
              const stNm: string = geo.properties.st_nm;
              const abbr = TOPOJSON_NAME_TO_STATE_ABBR[stNm];
              const entry = abbr ? byCode.get(abbr) : undefined;
              const isSelected = abbr !== undefined && selectedSet.has(abbr);
              const t = entry && max > min ? (entry.value - min) / (max - min) : null;
              // Selected states get a fixed teal fill regardless of the ramp
              // value underneath — selection must read independent of
              // whatever the metric shading happens to be for that state.
              const rampFill = t !== null ? ramp(t) : '#EEF3F6';
              const fill = isSelected ? '#17A2AE' : rampFill;

              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  onClick={() => abbr && onSelectState(abbr)}
                  style={{
                    default: {
                      fill,
                      stroke: isSelected ? '#E4783C' : 'rgba(10,46,76,0.28)',
                      strokeWidth: isSelected ? 1.8 : 0.4,
                      outline: 'none',
                      cursor: abbr ? 'pointer' : 'default',
                    },
                    hover: {
                      fill: isSelected ? '#128d98' : t !== null ? ramp(Math.min(1, t + 0.08)) : '#EEF3F6',
                      stroke: '#0A2E4C',
                      strokeWidth: 1,
                      outline: 'none',
                    },
                    pressed: {
                      fill,
                      outline: 'none',
                    },
                  }}
                >
                  <title>{entry ? `${entry.stateName} · ${entry.value}` : `${stNm} · no data`}</title>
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
