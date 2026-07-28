# Prompt for Claude Code: Replicate the "Landscape Intelligence" Design System

Build the UI using the following design system and component patterns, extracted from an existing reference dashboard. Implement this in whatever stack the project already uses (React/plain HTML/etc.) — the patterns below describe visual design and behavior, not literal markup to copy.

## Design tokens

**Page background**: `#F2F5F7`

**Typography**: two-font system —
- `'Public Sans'` (sans-serif) for all UI chrome: labels, buttons, chips, body text, table values.
- `'Source Serif 4'` (serif) reserved specifically for emphasis numbers and headlines — big KPI figures, entity names in detail views, formula readouts. This sans/serif contrast is a deliberate signature of the design: serif = "this is the data," sans = "this is the interface around the data."
- Sizes run small and dense: most UI text sits between 9.5–13px; hero KPI numbers go up to 24–52px serif.

**Border radius scale**: 4–7px for buttons/inputs, 8–10px for cards/panels, 14–20px (fully rounded) for pills and chips.

**Borders**: hairline 1px throughout, using a three-step lightness scale depending on emphasis: `#DFE7EC` (primary dividers) → `#E6EDF1` → `#EEF3F6` (subtlest).

**Color system**:
| Role | Colors |
|---|---|
| Brand/primary (navy) | `#0A2E4C` — header background, primary headline text |
| Teal accent | `#17A2AE` (brand mark / primary buttons), `#0F7E8B` (secondary teal, chart series, progress bars), `#128d98` (hover state) |
| Selection accent | `#E4783C` (orange) — used exclusively for "this is selected/active" states: selected map regions, hover outlines |
| Secondary text | `#5E7488` (labels/subtext), `#9AACB9` (placeholder/tertiary), `#37506A` (formula readouts, paired with serif) |
| Dark text variants | `#16293A`, `#274257`, `#082E48` |
| Status — positive/fresh | `#3A8E5F` (green) |
| Status — warning/stale | `#B4502F` (rust) — paired with tint `#FBEDE7`/`#FBF6EC` for callout backgrounds |
| Status — secondary source tag | `#C98A2B` / `#7A5B1E` (amber) — paired with tint `#EDE0C4` |
| Card/panel backgrounds | `#F7FAFB` (default card fill), `#E6F4F5` / `#DCEBEC` / `#F2F7F8` (teal-tinted highlight panels) |
| Chart series palette (6-color rotation) | navy → teal → orange → amber → purple (`#7A4FB0`) → green |

## Layout structure

**Header bar** — fixed, 56px tall, navy (`#0A2E4C`) background, white text:
- Left: small rounded-square logo mark (teal fill, bold serif monogram) + product name (small caps, letter-spaced ~2px) + a muted one-line subtitle beneath it.
- Center: horizontal nav tabs, pill or underline style, for top-level app sections.
- Right: a small "synced/status" pill outline + one solid teal CTA button.

**Filter control strip(s)** — directly below the header, white background, thin bottom border, content wraps in a flex row:
- Each filter dimension gets its own group: a small-caps, letter-spaced, muted-gray label (e.g. "ISSUE AREA", "INDICATORS · multi-select") followed by a row of pill/chip buttons.
- Active chips in multi-select groups show a checkmark or bullet glyph prefix.
- A distinct thin strip between filter rows can show a "live formula" readout — the computed metric name plus its formula, in the serif font, muted-navy color (`#37506A`) — a nice pattern for showing users exactly how a composite/derived metric is built in real time as they change selections.
- A breadcrumb/scope row shows the current selection as colored pill chips (e.g. "India / StateA ✕ / StateB ✕ · clear") plus an inline national-average readout alongside.

**Main analytics row — fixed three-column layout**:
- Card style is consistent everywhere: white background, 1px `#DFE7EC` border, 8–10px radius, ~16px padding, a bold ~13px card title with a muted ~10.5px subtitle beneath it.
- **Column 1 — Map card** (left): SVG choropleth with a sequential color ramp (light teal → dark navy), click-to-select regions, a horizontal gradient legend bar with low/high labels, and a small caption noting data vintage/source. When a region is selected, an inset drill-down choropleth (or grid fallback while boundary data loads) appears beneath it for the next level down.
- **Column 2 — Trend/line chart card** (middle): custom SVG line chart. Each series gets a legend line above the chart showing a color swatch, series name, end value, delta, and a CAGR badge. Use a dashed line for a "baseline/national average" reference series and solid colored lines for user-selected entities — so the chart visually reads as "compare selected things against the baseline."
- **Column 3 — Chat/insights panel** (right): see below. This sits in the row itself, not as a page-level overlay.

**Below the main row** (appears beneath all three columns, spanning full width):
- **No selection**: ranking panels — simple horizontal bar-rank lists (rank number, name, proportional bar, value), one ranked by population affected and one by indicator level, each row clickable to drill in further.
- **One or more entities selected**: a detail/dossier panel per selected entity, stacked vertically — serif headline naming the entity, a row of 4 KPI stat cards, then a two-column layout below: a ranked sub-entity table on the left, a peer/comparison bar chart on the right, and a highlighted note callout at the bottom.

**Source/provenance footer strip**: small pill badges — colored dot + source name + period — appearing wherever data is shown, with a hover tooltip for caveats. Treat this as a reusable pattern applied consistently, not a one-off.

**Chat/insights panel**: occupies the third column of the main row (~330px wide), collapsible via a header button whose label swaps between an "open" and "closed" state label — but defaults open and reads as part of the row's layout, not a floating overlay.

## Chart functionality specifications

Each chart needs to do more than render — these are the functional requirements per chart type.

### Map (Column 1)
- Click a region to toggle it in/out of the selection set; support selecting multiple regions at once (plain click toggles membership — no modifier key required).
- Selected regions get a distinct outline (orange accent) so they stay visually identifiable against the color-ramp fill.
- Hover shows a tooltip: region name, current metric value, unit, and data period.
- A visible "clear selection" action, in addition to removing individual regions via their pill chips elsewhere on screen.
- The color ramp and its legend (min/max) reflect whatever metric is currently active and update immediately when the indicator selection changes.
- When one or more regions are selected, reveal a nested drill-down choropleth for the next administrative level down (districts within the selected states), using the same color ramp, hover, and click-to-select behavior, feeding its own selection set.
- Chart ↔ table toggle: swap the map for a plain sortable table of the same values (region, value, rank) — needed for accessibility and for anyone who wants exact numbers rather than shading.
- CSV export scoped to exactly what's currently shown, plus source/vintage citation visible on the card.

### Trend/line chart (Column 2)
- One line per currently selected entity, plus a constant baseline/reference line (e.g., national average) that's always visible regardless of selection.
- Selecting/deselecting a region on the map immediately adds/removes its line — no separate "apply" step.
- Each series' legend entry is independently clickable to show/hide just that line (a "temporarily hide" action, distinct from removing the entity from the selection set entirely).
- Hovering/scrubbing across the chart shows a vertical guide line plus a tooltip listing every currently visible series' value at that point in time.
- Per-series badges — end value, delta over the selected period, and CAGR — recompute live whenever the time-period filter changes.
- The time-period multi-select should actually control which points are plotted (re-drawing the plotted range), not just relabel the same fixed line.
- If multiple indicators are selected at once (composite mode), give the user a way to decompose it — either small-multiple mini-charts per indicator, or a toggle between "composite index" and "each indicator separately." Don't force a blended line with no way to see the underlying components.
- Chart ↔ table toggle: same data as a plain year × entity grid.
- CSV export of exactly the plotted series and date range, plus a source/vintage tag under each x-axis point (reuse the pill-badge citation pattern here).

### Ranking panels (below the row, no selection)
- Bar view by default; add a toggle to a line/sparkline view and a plain table view.
- Clicking an entity in the ranking selects it — this should be the *same* underlying selection action as clicking it on the map, not a separate mechanism that can fall out of sync.
- Sort control: by value or alphabetically.
- Show top 10 by default with an option to expand to the full list.
- CSV export + source citation, consistent with every other chart.

### Dossier / peer-comparison panel (below the row, on selection)
- Peer bar chart: hover for exact values; clicking a peer entity jumps the selection to that peer, so a user can "walk" between comparisons without going back to the map.
- District ranking table: sortable by any column (name, level, headcount, vs-state-average); clicking a row selects that district for the next drill-down level.
- Chart ↔ table toggle and CSV export on both the peer chart and the district table.
- Each of the 4 KPI stat cards names its source/vintage on hover, consistent with the citation pattern used everywhere else.

### Chat panel (Column 3)
Not a chart, but should behave like a context-aware layer over the charts rather than a generic assistant:
- Every message sent includes the current filter state (issue area, indicators, periods, selected entities) so responses are grounded in what's actually on screen.
- Full conversation history persists across turns within a session.
- Should be able to reference specific values currently shown in the charts when answering (e.g., quoting a visible CAGR or ranking back to the user), rather than answering generically.

## Micro-interactions
- Hover states: subtle opacity dips (~0.82–0.92) or slight scale-up (~1.12) on interactive map/grid tiles; border color shifts to the teal accent on chip/button hover.
- A brief fade-up entrance animation for newly revealed sections (e.g., a detail panel appearing after selection).
- Lightweight toast notifications (floating bottom bar) for any not-yet-built feature stubs.

## State/interaction model
Model the app around one central state object holding: active tab/section, selected filter values (as arrays, since most filters are multi-select), selected entities (array, to support multi-select comparison), chat open/closed, and any active scenario/mode toggle. Layer computed/derived values on top reactively (e.g. "is this a composite metric," the formula string, per-entity computed values, rankings, chart series) rather than storing them directly — so everything recalculates automatically when a filter changes. In React this maps directly onto state + derived values via `useMemo`; the same pattern works with any comparable reactive-state approach.
