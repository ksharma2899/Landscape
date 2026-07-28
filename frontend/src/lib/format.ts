/** Indian numbering scale for large counts — "X.X Cr" (>=1,00,00,000),
 * "X.X L" (>=1,00,000), else the plain rounded number. Used wherever a raw
 * headcount (people/children impacted) would otherwise be unreadable. */
export function formatIndianScale(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_00_00_000) return `${(n / 1_00_00_000).toFixed(1)} Cr`;
  if (abs >= 1_00_000) return `${(n / 1_00_000).toFixed(1)} L`;
  return Math.round(n).toLocaleString();
}
