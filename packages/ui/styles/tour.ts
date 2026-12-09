// No shadcn item: hamur's Tour, with its component ID as slug (docs/design/log/tour.md,
// decision 51). The Backdrop dims the page with the hole cut out of it, the Spotlight draws a ring
// at the hole, and the Popup is `popover`'s, narrowed to the room the Positioner has. The moves of
// the Spotlight and the Positioner between steps are transitions that a scroll or a resize
// (`data-instant`) and `prefers-reduced-motion` turn off.

export const tourBackdropClassName =
  'z-50 bg-black/50 duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none'

/** A ring at the hole, over the Backdrop and under the Popup. */
export const tourSpotlightClassName =
  'z-50 ring-2 ring-primary transition-[left,top,width,height,border-radius,opacity] duration-200 ease-out data-instant:transition-none data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none forced-colors:outline-2 forced-colors:outline-solid'

export const tourPositionerClassName =
  'isolate z-50 transition-[left,top,transform] duration-200 ease-out data-instant:transition-none motion-reduce:transition-none'

export const tourPopupClassName =
  'z-50 flex w-72 max-w-[min(24rem,var(--available-width))] origin-(--transform-origin) flex-col gap-4 rounded-md bg-popover p-4 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-centered:max-w-[min(24rem,100vw-2rem)] motion-reduce:animate-none'

/** Drawn by the app inside the Popup, as the Popup renders no arrow of its own. */
export const tourArrowClassName =
  'z-50 size-2.5 rotate-45 rounded-[2px] bg-popover fill-popover ring-1 ring-foreground/10 data-[side=bottom]:-top-1 data-[side=inline-end]:top-1/2! data-[side=inline-end]:-left-1 data-[side=inline-end]:-translate-y-1/2 data-[side=inline-start]:top-1/2! data-[side=inline-start]:-right-1 data-[side=inline-start]:-translate-y-1/2 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-1'

export const tourTitleClassName = 'text-base leading-snug font-medium'

export const tourDescriptionClassName = 'text-muted-foreground'

export const tourProgressClassName = 'text-xs text-muted-foreground tabular-nums'

/** Previous, Next, Skip and Close over `buttonVariants`: Previous dimmed on the first step, where it stays focusable. */
export const tourButtonClassName = 'data-disabled:cursor-not-allowed data-disabled:opacity-50'
