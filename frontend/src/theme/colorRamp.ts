/** Shared sequential ramp (light teal -> teal -> navy) for every choropleth-style
 * visualization — the state map and the district grid fallback both use it so a
 * given value always reads as the same shade regardless of which one renders it. */
export function ramp(t: number): string {
  const stops: [number, number, number][] = [
    [214, 236, 235],
    [23, 124, 135],
    [8, 46, 72],
  ];
  const [a, c] = t < 0.5 ? [stops[0], stops[1]] : [stops[1], stops[2]];
  const u = (t < 0.5 ? t : t - 0.5) * 2;
  return `rgb(${a.map((x, i) => Math.round(x + (c[i] - x) * u)).join(',')})`;
}
