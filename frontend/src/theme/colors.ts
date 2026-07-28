/** Palette for distinguishing multiple selected districts/states across chips and comparison charts. */
export const COMPARISON_PALETTE = ['#0A2E4C', '#0F7E8B', '#E4783C', '#C98A2B', '#7A4FB0', '#3A8E5F'];

export function comparisonColor(index: number): string {
  return COMPARISON_PALETTE[index % COMPARISON_PALETTE.length];
}
