// shadcn base-vega `toast` (packages/ui/test/fixtures/shadcn/toast.json, fetched 2026-11-06), which is already
// built on Base UI's Toast: the stacking and swipe classes read Base UI's `data-expanded`,
// `data-limited`, `data-behind`, `data-swipe-direction` and `--toast-*` variables unchanged. The
// root's several strings are joined into one, in base-vega's order. shadcn's `sonner` item (the
// sonner library) has no counterpart: `toast` is shipped in its place (BN-331, question 9).

export const toastViewportClassName =
  'pointer-events-none fixed inset-x-4 bottom-4 z-50 mx-auto w-auto max-w-sm outline-none sm:right-4 sm:left-auto sm:mx-0 sm:w-full'

export const toastClassName =
  "group/toast pointer-events-auto absolute right-0 bottom-0 z-[calc(1000-var(--toast-index))] w-full origin-bottom rounded-2xl border bg-popover text-popover-foreground shadow-lg will-change-transform outline-none select-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))] h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_500ms_cubic-bezier(0.22,1,0.36,1),opacity_500ms,height_150ms] after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-[''] data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))] data-limited:opacity-0 data-starting-style:[transform:translateY(150%)] [&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)] data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))] data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))] data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))] data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))] data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))] data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))] data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))] data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]"

export const toastContentClassName =
  'flex h-full items-center gap-3 overflow-hidden p-4 wrap-anywhere transition-opacity duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] data-behind:opacity-0 data-expanded:opacity-100'

export const toastTitleClassName = 'text-sm font-medium'

export const toastDescriptionClassName = 'text-sm text-muted-foreground'

/** The action, an `outline` `sm` Button by default. */
export const toastActionClassName = 'shrink-0'

/** The close button, a `ghost` `icon-sm` Button by default, with a larger hit area. */
export const toastCloseClassName =
  "relative shrink-0 text-muted-foreground after:absolute after:-inset-2 after:content-[''] hover:text-foreground"

/** The wrapper of the icon `ToastList` shows for a toast's `type`. */
export const toastIconClassName =
  "shrink-0 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"

/** The `error` type's icon. */
export const toastIconErrorClassName = 'text-destructive'

/** The `loading` type's icon. */
export const toastIconLoadingClassName = 'animate-spin'

/** The column `ToastList` puts the title and description in. */
export const toastTextClassName = 'flex min-w-0 flex-1 flex-col gap-1'

export const toastPositionerClassName =
  'z-50 w-max max-w-[calc(100vw-2rem)] data-anchor-hidden:invisible *:data-[slot=toast]:relative *:data-[slot=toast]:transform-none'

export const toastArrowClassName =
  'size-2 rotate-45 bg-popover data-[side=top]:-bottom-1 data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1'
