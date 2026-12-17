# Calendar Heatmap

A range of days as a grid of shaded cells, one per day, in week columns, each day's value mapped to a level.

## Usage

Give `CalendarHeatmap` the `data` (a number per date, `2026-03-10`), and put a `CalendarHeatmapViewport` with a `CalendarHeatmapGrid` in it. The Grid's function child gets the layout (Vue: the default slot's props; Svelte: the `children` snippet; Angular: `#grid="uiCalendarHeatmapGrid"` and `grid.layout()`): render a `CalendarHeatmapCaption`, a `CalendarHeatmapGridHeader` with a `CalendarHeatmapCornerCell` and one `CalendarHeatmapMonthHeader` per month, and a `CalendarHeatmapGridBody` with a `CalendarHeatmapGridRow` per row, each holding a `CalendarHeatmapWeekdayHeader` and a `CalendarHeatmapCell` per day. A `CalendarHeatmapLegend` with a `CalendarHeatmapLegendItem` per level is the key, and a `CalendarHeatmapActiveDay` shows the day that is hovered or focused as text. `getAriaValueText` turns a value into your words for each day's name. The keys, the range selection, the layout and the status announcements come from the headless [Calendar Heatmap](/docs/calendar-heatmap).

## Examples

| Example | Shows                                                                                                                                           |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Default | A year of contributions up to today, a Legend from Less to More, the active day beside it and a [Tooltip](/ui/components/tooltip) on every day. |

## Notes

A cell is shaded from `muted` towards `primary` by the `--calendar-heatmap-level` it writes; level 0 keeps an inset edge and every other level is at least 3:1 against the page, in light and dark. The value is never in the shade alone: each day is named by its value and full date, the active day and the Tooltip show the same text, and the legend items describe the levels in text. Today has a 1 pixel inner ring, a chosen day or range a thicker one, and the focused day an outline, so state is shape as well as colour. In forced colors the shade is gone and the level is the size of a dot in the cell. Cells are 12 pixels, the dense view that the essential exception of WCAG 2.5.8 covers; the vertical grid (`orientation="vertical"`) draws 24 pixel cells. The Viewport scrolls sideways at narrow widths with the weekday column kept in view. The legend's classes cover the default five levels. This item takes Base UI's component ID as its slug and one name per part, and lists [Tooltip](/ui/components/tooltip) as a dependency for the example.
