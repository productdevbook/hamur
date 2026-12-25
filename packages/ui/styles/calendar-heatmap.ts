// No shadcn item: hamur's Calendar Heatmap, with its component ID as slug. A day is a small cell
// shaded from `muted` towards `primary` by the `--calendar-heatmap-level` the cell writes (level 0
// stays `muted` with an edge; from level 1 the shade is at least 3:1 against the page), and the
// value is always in the cell's name, never in its shade alone. Today is ringed, a chosen day or
// range is ringed thicker, and in forced colors the level is the size of a dot in the cell.
// The legend's classes cover the default five levels.

export const calendarHeatmapClassName =
  'group/calendar-heatmap flex w-full min-w-0 flex-col gap-2.5 text-xs [--heatmap-cell:--spacing(3)] data-[orientation=vertical]:w-fit data-[orientation=vertical]:[--heatmap-cell:--spacing(6)]'

/** The scroll container; the weekday column stays in view while it scrolls. */
export const calendarHeatmapViewportClassName =
  'overflow-x-auto pb-1 [scroll-padding-inline-start:--spacing(10)]'

export const calendarHeatmapGridClassName = 'border-separate border-spacing-3 in-data-[orientation=vertical]:border-spacing-[3px]'

export const calendarHeatmapCaptionClassName = 'sr-only'

export const calendarHeatmapCornerCellClassName = 'p-0'

export const calendarHeatmapMonthHeaderClassName =
  'pe-1 text-start text-[11px] leading-(--heatmap-cell) font-normal whitespace-nowrap text-foreground/70 align-top'

/** The weekday's name: all of them in the vertical grid, Monday, Wednesday and Friday in the horizontal one. */
export const calendarHeatmapWeekdayHeaderClassName =
  'pe-1 text-start text-[11px] leading-(--heatmap-cell) font-normal whitespace-nowrap text-foreground/70 in-data-[orientation=vertical]:text-center in-data-[orientation=horizontal]:[&:not([data-weekday="1"],[data-weekday="3"],[data-weekday="5"])]:text-transparent [tbody_&]:sticky [tbody_&]:start-0 [tbody_&]:z-1 [tbody_&]:bg-background'

export const calendarHeatmapCellClassName =
  'box-border h-(--heatmap-cell) min-w-(--heatmap-cell) cursor-default rounded-xs p-0 outline-none [background:color-mix(in_oklab,var(--primary)_min(100%,calc(40%+var(--calendar-heatmap-level,0)*15%)),var(--muted))] data-[level=0]:[background:var(--muted)] data-[level=0]:inset-ring data-[level=0]:inset-ring-foreground/15 data-padding:bg-transparent! data-padding:inset-ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-today:inset-ring-1 data-today:inset-ring-foreground data-in-range:inset-ring-2 data-in-range:inset-ring-foreground data-preview:inset-ring-2 data-preview:inset-ring-foreground/60 data-range-end:inset-ring-3 data-range-end:inset-ring-foreground data-range-start:inset-ring-3 data-range-start:inset-ring-foreground data-selected:inset-ring-3 data-selected:inset-ring-foreground forced-colors:border forced-colors:border-[CanvasText] forced-colors:[background:radial-gradient(CanvasText_calc(var(--calendar-heatmap-level,0)*18%),Canvas_0)] forced-colors:[forced-color-adjust:none] forced-colors:data-padding:border-0! forced-colors:data-padding:bg-none!'

export const calendarHeatmapLegendClassName =
  'ms-auto flex flex-wrap items-center gap-x-1.5 gap-y-1 text-foreground/70'

/** A level of the legend; its text (the values it covers) is read by assistive technology only. */
export const calendarHeatmapLegendItemClassName =
  'inline-block size-3 overflow-hidden rounded-xs text-[0px] text-transparent [--level:0] data-[level=1]:[--level:1] data-[level=2]:[--level:2] data-[level=3]:[--level:3] data-[level=4]:[--level:4] [background:color-mix(in_oklab,var(--primary)_min(100%,calc(40%+var(--level)*15%)),var(--muted))] data-[level=0]:[background:var(--muted)] data-[level=0]:inset-ring data-[level=0]:inset-ring-foreground/15 forced-colors:border forced-colors:border-[CanvasText] forced-colors:[background:radial-gradient(CanvasText_calc(var(--level)*18%),Canvas_0)] forced-colors:[forced-color-adjust:none]'

/** The day under the pointer or in focus, as text: beside the legend or inside a tooltip. */
export const calendarHeatmapActiveDayClassName = 'min-h-4'
