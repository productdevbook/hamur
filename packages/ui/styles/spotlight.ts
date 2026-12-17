// No shadcn item: hamur's own Spotlight, a command palette in a modal dialog, under its component
// ID with one name per part. The Popup is `dialog`'s content opened as `command`'s dialog is: placed
// a third of the way down, no padding of its own, the list of `command` in it. The Title and the
// Description name the dialog for assistive technology and are visually hidden, as
// `CommandDialog`'s header is. The Trigger and the Close take `button`'s `buttonVariants` in the
// framework files. Base UI's Empty part stays in the page with no children while items match, so its
// padding is dropped then (`empty:p-0`).

export const spotlightTriggerClassName = 'gap-2'

export const spotlightBackdropClassName =
  'fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0'

/** The Popup positions itself, so the Viewport has no box of its own. */
export const spotlightViewportClassName = 'contents'

export const spotlightPopupClassName =
  'fixed top-1/3 left-1/2 z-50 flex max-h-[min(32rem,calc(100dvh-2rem))] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col overflow-hidden rounded-xl bg-popover p-1 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-lg data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export const spotlightTitleClassName = 'sr-only'

export const spotlightDescriptionClassName = 'sr-only'

export const spotlightCloseClassName = 'absolute end-1.5 top-1.5 shrink-0'

export const spotlightCloseLabelClassName = 'sr-only'

export const spotlightInputClassName =
  'h-9 w-full shrink-0 rounded-lg border border-input/30 bg-input/30 ps-2.5 pe-10 py-1 text-sm shadow-none outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'

export const spotlightListClassName =
  'min-h-0 flex-1 scroll-py-1 overflow-x-hidden overflow-y-auto p-1 outline-none [scrollbar-width:none] data-empty:p-0 [&::-webkit-scrollbar]:hidden'

export const spotlightGroupClassName = 'text-foreground'

export const spotlightGroupLabelClassName = 'px-2 py-1.5 text-xs font-medium text-muted-foreground'

export const spotlightItemClassName =
  "relative flex cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted data-highlighted:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-highlighted:**:[svg]:text-foreground"

export const spotlightSeparatorClassName = '-mx-1 my-1 h-px w-auto bg-border'

export const spotlightEmptyClassName = 'py-6 text-center text-sm text-muted-foreground empty:p-0'

export const spotlightStatusClassName =
  'border-t px-3 py-2 text-xs text-muted-foreground empty:border-0 empty:p-0'
