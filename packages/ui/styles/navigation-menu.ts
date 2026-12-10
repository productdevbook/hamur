import { cva } from 'class-variance-authority'

// shadcn base-vega `navigation-menu` (packages/ui/test/fixtures/shadcn/navigation-menu.json, fetched
// 2026-11-05), a Base UI NavigationMenu. Where base-vega carries Radix's attributes they are
// written as Base UI's:
// - the content's `data-starting-style:data-activation-direction=left:…` is not a Tailwind
//   variant and generates nothing; it is written `data-[activation-direction=left]:`, which
//   matches Base UI's `data-activation-direction`, and Radix's `data-[motion=from-end]`-style
//   keyframes beside it, which that slide replaces, are left out;
// - the link's `data-[active=true]:` is `data-active:` (Base UI writes it without a value);
// - the indicator, a Base UI `NavigationMenu.Icon`, fades in on `data-popup-open:` for Radix's
//   `data-[state=visible]:`. Radix's `data-[state=hidden]:` fade-out is left out: Radix unmounts
//   the indicator after it, while the icon stays, so a fade-out on `not-data-popup-open` would run
//   on every mount and leave it visible.
// Radix's `group-data-[viewport=false]/navigation-menu:` (a root without a viewport) is kept as
// base-vega has it; Base UI always renders the viewport here, so those classes never apply.

export const navigationMenuClassName =
  'group/navigation-menu relative flex max-w-max flex-1 items-center justify-center'

export const navigationMenuListClassName =
  'group flex flex-1 list-none items-center justify-center gap-0'

export const navigationMenuItemClassName = 'relative'

export const navigationMenuTriggerStyle = cva(
  'group/navigation-menu-trigger inline-flex h-9 w-max items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-all outline-none hover:bg-muted focus:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-popup-open:bg-muted/50 data-popup-open:hover:bg-muted data-open:bg-muted/50 data-open:hover:bg-muted data-open:focus:bg-muted',
)

/** Merged after `navigationMenuTriggerStyle()` on the trigger. */
export const navigationMenuTriggerClassName = 'group'

/** The chevron the trigger renders after its children. */
export const navigationMenuTriggerIconClassName =
  'relative top-px ml-1 size-3 transition duration-300 group-data-popup-open/navigation-menu-trigger:rotate-180 group-data-open/navigation-menu-trigger:rotate-180'

export const navigationMenuContentClassName =
  'h-full w-auto p-2 pr-2.5 transition-[opacity,transform,translate] duration-[0.35s] ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:data-[activation-direction=left]:translate-x-[50%] data-ending-style:data-[activation-direction=right]:translate-x-[-50%] data-starting-style:data-[activation-direction=left]:translate-x-[-50%] data-starting-style:data-[activation-direction=right]:translate-x-[50%] group-data-[viewport=false]/navigation-menu:rounded-md group-data-[viewport=false]/navigation-menu:bg-popover group-data-[viewport=false]/navigation-menu:text-popover-foreground group-data-[viewport=false]/navigation-menu:shadow group-data-[viewport=false]/navigation-menu:ring-1 group-data-[viewport=false]/navigation-menu:ring-foreground/10 group-data-[viewport=false]/navigation-menu:duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 **:data-[slot=navigation-menu-link]:focus:ring-0 **:data-[slot=navigation-menu-link]:focus:outline-none group-data-[viewport=false]/navigation-menu:data-open:animate-in group-data-[viewport=false]/navigation-menu:data-open:fade-in-0 group-data-[viewport=false]/navigation-menu:data-open:zoom-in-95 group-data-[viewport=false]/navigation-menu:data-closed:animate-out group-data-[viewport=false]/navigation-menu:data-closed:fade-out-0 group-data-[viewport=false]/navigation-menu:data-closed:zoom-out-95'

export const navigationMenuPositionerClassName =
  'isolate z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left,right,bottom] duration-[0.35s] ease-[cubic-bezier(0.22,1,0.36,1)] data-instant:transition-none data-[side=bottom]:before:top-[-10px] data-[side=bottom]:before:right-0 data-[side=bottom]:before:left-0'

/** The popup inside the positioner. */
export const navigationMenuPopupClassName =
  'data-[ending-style]:easing-[ease] xs:w-(--popup-width) relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) rounded-lg bg-popover text-popover-foreground shadow ring-1 ring-foreground/10 transition-[opacity,transform,width,height,scale,translate] duration-[0.35s] ease-[cubic-bezier(0.22,1,0.36,1)] outline-none data-ending-style:scale-90 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-90 data-starting-style:opacity-0'

/** The viewport inside the popup. */
export const navigationMenuViewportClassName = 'relative size-full overflow-hidden'

export const navigationMenuLinkClassName =
  "flex items-center gap-1.5 rounded-md p-2 text-sm transition-all outline-none hover:bg-muted focus:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 in-data-[slot=navigation-menu-content]:rounded-sm data-active:bg-muted/50 data-active:hover:bg-muted data-active:focus:bg-muted [&_svg:not([class*='size-'])]:size-4"

export const navigationMenuIndicatorClassName =
  'top-full z-1 flex h-1.5 items-end justify-center overflow-hidden data-popup-open:animate-in data-popup-open:fade-in'

/** The arrow inside the indicator. */
export const navigationMenuIndicatorArrowClassName =
  'relative top-[60%] h-2 w-2 rotate-45 rounded-tl-sm bg-border shadow-md'
