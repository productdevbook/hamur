export const segmentGroupClassName =
  'relative isolate inline-flex h-9 w-fit items-center rounded-lg bg-muted p-[3px] text-muted-foreground data-[orientation=vertical]:h-fit data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch'

export const segmentGroupIndicatorClassName =
  'pointer-events-none absolute top-0 left-0 -z-10 h-(--active-segment-height) w-(--active-segment-width) translate-x-(--active-segment-left) translate-y-(--active-segment-top) rounded-md border border-foreground/50 bg-background shadow-sm transition-[translate,width,height] duration-200 ease-out data-resizing:transition-none motion-reduce:transition-none dark:bg-input/30 forced-colors:border-[Highlight] forced-colors:bg-[Highlight]'

export const segmentGroupItemClassName =
  "relative inline-flex h-[calc(100%-1px)] min-h-6 min-w-6 flex-1 cursor-default items-center justify-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium whitespace-nowrap text-foreground/60 transition-colors outline-none select-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring data-checked:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 data-[orientation=vertical]:w-full data-[orientation=vertical]:justify-start forced-colors:data-checked:text-[HighlightText] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
