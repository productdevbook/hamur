// shadcn base-vega `chart` (packages/ui/test/fixtures/shadcn/chart.json, fetched 2026-11-06), on Unovis in place
// of Recharts. base-vega's `[&_.recharts-…]` selectors become Unovis's own CSS variables: the axis
// ticks in `muted-foreground`, the grid and domain lines in `border`, and `--vis-color0` to
// `--vis-color4` (Unovis's default series colours) on the `--chart-1` to `--chart-5` tokens.
// base-vega's conditional indicator strings are one constant each.

export const chartContainerClassName =
  'flex aspect-video flex-col justify-center text-xs [--vis-axis-domain-color:var(--border)] [--vis-axis-font-family:inherit] [--vis-axis-grid-color:var(--border)] [--vis-axis-tick-color:var(--border)] [--vis-axis-tick-label-color:var(--muted-foreground)] [--vis-color0:var(--chart-1)] [--vis-color1:var(--chart-2)] [--vis-color2:var(--chart-3)] [--vis-color3:var(--chart-4)] [--vis-color4:var(--chart-5)] [--vis-font-family:inherit]'

/** The Unovis XY container: the plot fills what the legend leaves. Unovis leaves the axis labels 4px short of room. */
export const chartPlotClassName = 'relative min-h-0 w-full flex-1 [&_svg]:overflow-visible'

/** The table view: every value of the chart, for screen readers. */
export const chartTableClassName = 'sr-only'

/** The hover and keyboard layer over the plot area: one column per datum. */
export const chartTooltipClassName = 'absolute grid outline-hidden'

export const chartTooltipTriggerClassName =
  'relative h-full min-w-0 outline-hidden focus-visible:inset-ring-2 focus-visible:inset-ring-ring/50'

/** `cursor="band"`: the column under the pointer or focus is shaded, base-vega's `fill-muted`. */
export const chartTooltipCursorBandClassName = 'data-popup-open:bg-muted/50'

/** `cursor="line"`: a hairline at the column's centre, base-vega's `stroke-border`. */
export const chartTooltipCursorLineClassName =
  'before:absolute before:inset-y-0 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-border before:opacity-0 data-popup-open:before:opacity-100'

export const chartTooltipPositionerClassName = 'isolate z-50'

export const chartTooltipPopupClassName =
  'z-50 origin-(--transform-origin) data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const chartTooltipContentClassName =
  'grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl'

export const chartTooltipLabelClassName = 'font-medium'

export const chartTooltipListClassName = 'grid gap-1.5'

export const chartTooltipItemClassName =
  'flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground'

/** `indicator="dot"`, added to the item. */
export const chartTooltipItemDotClassName = 'items-center'

export const chartTooltipIndicatorClassName =
  'shrink-0 rounded-[2px] border-(--color-border) bg-(--color-bg)'

export const chartTooltipIndicatorDotClassName = 'h-2.5 w-2.5'

export const chartTooltipIndicatorLineClassName = 'w-1'

export const chartTooltipIndicatorDashedClassName =
  'w-0 border-[1.5px] border-dashed bg-transparent'

/** `indicator="dashed"` with a single series, whose label then sits beside the value. */
export const chartTooltipIndicatorNestedDashedClassName = 'my-0.5'

export const chartTooltipValueRowClassName = 'flex flex-1 justify-between leading-none'

export const chartTooltipValueRowNestedClassName = 'items-end'

export const chartTooltipValueRowFlatClassName = 'items-center'

export const chartTooltipNameClassName = 'text-muted-foreground'

export const chartTooltipValueClassName = 'font-mono font-medium text-foreground tabular-nums'

export const chartLegendContentClassName = 'flex items-center justify-center gap-4'

/** `verticalAlign="top"`: the legend moves above the plot. */
export const chartLegendContentTopClassName = 'order-first pb-3'

export const chartLegendContentBottomClassName = 'pt-3'

export const chartLegendItemClassName =
  'flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground'

export const chartLegendIndicatorClassName = 'h-2 w-2 shrink-0 rounded-[2px]'
