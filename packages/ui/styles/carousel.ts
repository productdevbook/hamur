// shadcn base-vega `carousel` (packages/ui/test/fixtures/shadcn/carousel.json, fetched 2026-11-06).
// base-vega's conditional strings (horizontal or vertical) are split into one constant each, joined
// in its order. The chevrons' `cn-rtl-flip` is written `rtl:rotate-180` (BN-319).
// The headless Viewport is the scroller (inline `overflow: auto`), so it takes shadcn's slide
// container classes and hides its scrollbar; shadcn's outer `overflow-hidden` wrapper is gone.

export const carouselClassName = 'relative'

export const carouselViewportClassName = 'flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

export const carouselContentHorizontalClassName = '-ms-4'

export const carouselContentVerticalClassName = '-mt-4 flex-col'

export const carouselItemClassName = 'min-w-0 shrink-0 grow-0 basis-full'

export const carouselItemHorizontalClassName = 'ps-4'

export const carouselItemVerticalClassName = 'pt-4'

/** Shared by `CarouselPrevious` and `CarouselNext`. */
export const carouselButtonClassName = 'absolute touch-manipulation rounded-full'

export const carouselPreviousHorizontalClassName = 'inset-y-0 -start-12 my-auto'

export const carouselPreviousVerticalClassName = '-top-12 left-1/2 -translate-x-1/2 rotate-90'

export const carouselNextHorizontalClassName = 'inset-y-0 -end-12 my-auto'

export const carouselNextVerticalClassName = '-bottom-12 left-1/2 -translate-x-1/2 rotate-90'

export const carouselButtonIconClassName = 'rtl:in-data-[orientation=horizontal]:rotate-180'

/** The buttons' visually hidden labels ("Previous slide", "Next slide"). */
export const carouselButtonLabelClassName = 'sr-only'

/** `CarouselAutoplayControl`, which shadcn has no counterpart for. */
export const carouselAutoplayControlClassName =
  'absolute top-2 right-2 z-10 touch-manipulation rounded-full'

export const carouselTabListClassName =
  'flex flex-wrap items-center justify-center gap-1 data-[orientation=vertical]:flex-col'

export const carouselTabClassName =
  'inline-flex min-h-7 min-w-7 items-center justify-center rounded-md text-sm aria-selected:bg-primary aria-selected:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring'
