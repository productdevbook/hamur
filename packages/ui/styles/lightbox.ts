export const lightboxTriggerClassName =
  'relative block aspect-square cursor-zoom-in overflow-hidden rounded-lg border bg-muted p-0 outline-none transition-[box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [&_img]:size-full [&_img]:object-cover'

export const lightboxBackdropClassName =
  'fixed inset-0 z-50 bg-black/90 opacity-[calc(1_-_var(--lightbox-swipe-progress,0))] duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0'

export const lightboxPopupClassName =
  'fixed inset-0 z-50 grid grid-rows-[auto_minmax(0,1fr)_auto] text-white outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0'

export const lightboxTitleClassName = 'sr-only'

export const lightboxBarClassName = 'flex items-center gap-1 px-3 py-2'

export const lightboxValueClassName = 'me-auto text-sm text-white/80 tabular-nums'

export const lightboxControlClassName =
  "group/lightbox-control inline-flex size-9 shrink-0 touch-manipulation items-center justify-center rounded-full bg-white/10 text-white outline-none select-none transition-colors hover:bg-white/20 focus-visible:ring-3 focus-visible:ring-white/70 data-disabled:cursor-default data-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-5"

export const lightboxPreviousClassName =
  'absolute start-3 top-1/2 z-10 -translate-y-1/2 max-sm:hidden'

export const lightboxNextClassName = 'absolute end-3 top-1/2 z-10 -translate-y-1/2 max-sm:hidden'

export const lightboxControlIconClassName = 'rtl:rotate-180'

export const lightboxAutoplayPlayIconClassName = 'group-data-playing/lightbox-control:hidden'

export const lightboxAutoplayPauseIconClassName = 'hidden group-data-playing/lightbox-control:block'

export const lightboxFullscreenEnterIconClassName = 'group-data-fullscreen/lightbox-control:hidden'

export const lightboxFullscreenExitIconClassName =
  'hidden group-data-fullscreen/lightbox-control:block'

export const lightboxStageClassName = 'relative min-h-0'

export const lightboxViewportClassName = 'absolute inset-0 touch-none overflow-hidden'

export const lightboxSlideClassName =
  'absolute inset-0 flex flex-col items-center justify-center gap-2 transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] in-data-dismissing:transition-none in-data-swiping:transition-none in-data-zoomed:transition-none motion-reduce:transition-none sm:px-14'

export const lightboxImageClassName =
  'block min-h-0 w-full flex-1 object-contain transition-[transform,clip-path] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] select-none in-data-zoomed:cursor-grab in-data-zoomed:transition-none motion-reduce:transition-none'

export const lightboxCaptionClassName =
  'pb-2 text-center text-sm text-white/80 in-data-zoomed:invisible'

export const lightboxThumbnailsClassName =
  'flex justify-start gap-1.5 overflow-x-auto px-3 pt-2.5 pb-3.5 [&>:first-child]:ms-auto [&>:last-child]:me-auto'

export const lightboxThumbnailClassName =
  'h-10 w-14 shrink-0 cursor-pointer overflow-hidden rounded-sm p-0 opacity-60 outline-none hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-current:opacity-100 data-current:ring-2 data-current:ring-white [&_img]:size-full [&_img]:object-cover'
