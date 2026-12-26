// shadcn base-vega `slider` (packages/ui/test/fixtures/shadcn/slider.json, fetched 2026-11-05). shadcn's
// `data-horizontal:` and `data-vertical:` (custom variants of `shadcn/tailwind.css`, not in the
// theme) are written `data-[orientation=horizontal]:` and `data-[orientation=vertical]:`, which
// match Base UI's `data-orientation` (10 · As built, BN-319).

export const sliderClassName =
  'data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full'

export const sliderControlClassName =
  'relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-40 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col'

export const sliderTrackClassName =
  'relative grow overflow-hidden rounded-full bg-muted select-none forced-colors:outline-1 data-[orientation=horizontal]:h-1.5 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5'

export const sliderRangeClassName =
  'bg-primary select-none forced-colors:bg-[Highlight] data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full'

export const sliderThumbClassName =
  'block size-4 shrink-0 rounded-full border border-primary bg-white shadow-sm ring-ring/50 transition-[color,box-shadow] select-none hover:ring-4 has-focus-visible:ring-4 has-focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50'
