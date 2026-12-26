export const zoomableViewClassName =
  'flex w-full flex-wrap items-center justify-center gap-2 text-foreground'

export const zoomableViewViewportClassName =
  'group/view relative aspect-3/2 w-full overflow-hidden rounded-lg border bg-muted select-none data-zoomed:cursor-grab data-panning:cursor-grabbing outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const zoomableViewContentClassName =
  'block size-full origin-center object-contain [transform:translate(var(--zoomable-view-pan-x),var(--zoomable-view-pan-y))_scale(var(--zoomable-view-zoom))] motion-safe:transition-transform group-data-panning/view:transition-none group-data-pinching/view:transition-none'

export const zoomableViewZoomOutClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50'

export const zoomableViewValueClassName = 'min-w-14 text-center text-sm font-medium tabular-nums'

export const zoomableViewZoomInClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50'

export const zoomableViewResetClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50'

export const zoomableViewPanClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50'
