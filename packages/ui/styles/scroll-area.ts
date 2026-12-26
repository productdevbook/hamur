// shadcn base-vega `scroll-area` (packages/ui/test/fixtures/shadcn/scroll-area.json, fetched 2026-11-06), a
// Base UI ScrollArea. The scrollbar's `data-horizontal:`/`data-vertical:` are written
// `data-[orientation=…]:`, as in styles/separator.ts; Base UI writes `data-orientation`.

export const scrollAreaClassName = 'relative'

export const scrollAreaViewportClassName =
  'size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1'

export const scrollAreaScrollbarClassName =
  'flex touch-none p-px transition-colors select-none data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col data-[orientation=horizontal]:border-t data-[orientation=horizontal]:border-t-transparent data-[orientation=vertical]:h-full data-[orientation=vertical]:w-2.5 data-[orientation=vertical]:border-l data-[orientation=vertical]:border-l-transparent'

export const scrollAreaThumbClassName = 'relative flex-1 rounded-full bg-border forced-colors:bg-[CanvasText]'
