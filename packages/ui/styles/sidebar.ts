import { cva } from 'class-variance-authority'

// shadcn base-vega `sidebar` (packages/ui/test/fixtures/shadcn/sidebar.json, fetched 2026-11-06) on
// the headless Sidebar. Its parts write the state these classes read: the Panel (`group` and
// `peer`) carries `data-collapsed` (`rail` or `hidden`, absent while expanded), `data-closed`,
// `data-drawer` and `data-side` (`start` or `end`), and the styled Sidebar adds `data-variant`.
// base-vega's `data-collapsible=icon` is `data-collapsed=rail` and `offcanvas` is `hidden`. Left and
// right are `start` and `end`, so an end sidebar flips in right-to-left. Under the drawer query the
// Panel is the modal dialog: a fixed column whose backdrop is a spread shadow, since the headless
// Sidebar has no backdrop part. `no-scrollbar` (a `@utility` of `shadcn/tailwind.css`) is written
// `[scrollbar-width:none] [&::-webkit-scrollbar]:hidden`, `cn-rtl-flip` `rtl:rotate-180`, and the
// skeleton's random width a `--skeleton-width` with a 70% fallback.

export const sidebarWrapperClassName =
  'group/sidebar-wrapper flex min-h-svh w-full has-data-[variant=inset]:bg-sidebar'

/** `collapsible="none"`: the sidebar as a plain column. */
export const sidebarClassName =
  'flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground'

/**
 * The Panel: the `group` and `peer` its parts and `SidebarInset` key on. Under `md` it waits for the
 * drawer query to match, so the first paint is not a wide sidebar; as a drawer it slides in from
 * its side (`--sidebar-closed-x` is where it rests while closed).
 */
export const sidebarPanelClassName =
  'group peer text-sidebar-foreground max-md:not-data-drawer:hidden data-drawer:fixed data-drawer:inset-y-0 data-drawer:z-50 data-drawer:h-dvh data-drawer:w-72 data-drawer:bg-sidebar data-drawer:shadow-[0_0_0_100vmax_rgb(0_0_0/0.1)] data-drawer:transition-[transform,box-shadow] data-drawer:duration-200 data-drawer:ease-in-out data-drawer:outline-none data-drawer:data-[side=start]:start-0 data-drawer:data-[side=end]:end-0 data-[side=start]:[--sidebar-closed-x:-100%] data-[side=end]:[--sidebar-closed-x:100%] rtl:data-[side=start]:[--sidebar-closed-x:100%] rtl:data-[side=end]:[--sidebar-closed-x:-100%] data-drawer:data-ending-style:translate-x-(--sidebar-closed-x) data-drawer:data-starting-style:translate-x-(--sidebar-closed-x) data-drawer:data-ending-style:shadow-none data-drawer:data-starting-style:shadow-none'

export const sidebarGapClassName =
  'relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear group-data-[collapsed=hidden]:w-0 group-data-[side=end]:rotate-180 group-data-drawer:hidden'

/** The gap of the `floating` and `inset` variants. */
export const sidebarGapFloatingClassName =
  'group-data-[collapsed=rail]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]'

/** The gap of the `sidebar` variant. */
export const sidebarGapSidebarClassName = 'group-data-[collapsed=rail]:w-(--sidebar-width-icon)'

export const sidebarContainerClassName =
  'fixed inset-y-0 z-10 flex h-svh w-(--sidebar-width) transition-[inset-inline,width] duration-200 ease-linear group-data-[side=start]:start-0 group-data-[side=end]:end-0 group-data-[side=start]:group-data-[collapsed=hidden]:start-[calc(var(--sidebar-width)*-1)] group-data-[side=end]:group-data-[collapsed=hidden]:end-[calc(var(--sidebar-width)*-1)] group-data-drawer:static group-data-drawer:h-full group-data-drawer:w-full group-data-drawer:transition-none'

/** The container of the `floating` and `inset` variants. */
export const sidebarContainerFloatingClassName =
  'p-2 group-data-[collapsed=rail]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)] group-data-drawer:p-0'

/** The container of the `sidebar` variant. */
export const sidebarContainerSidebarClassName =
  'group-data-[collapsed=rail]:w-(--sidebar-width-icon) group-data-[side=start]:border-e group-data-[side=end]:border-s'

export const sidebarInnerClassName =
  'flex size-full flex-col bg-sidebar group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:shadow-sm group-data-[variant=floating]:ring-1 group-data-[variant=floating]:ring-sidebar-border'

/** The drawer's Close: out of sight on wide screens, where the Trigger collapses the sidebar. */
export const sidebarCloseClassName =
  'absolute end-2 top-2 z-20 hidden size-7 items-center justify-center rounded-md text-sidebar-foreground ring-sidebar-ring outline-hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 group-data-drawer:flex [&>svg]:size-4 [&>svg]:shrink-0'

/** The trigger's lucide `PanelLeft` icon. */
export const sidebarTriggerIconClassName = 'rtl:rotate-180'

/** Angular's trigger names itself with text; the other frameworks use `aria-label`. */
export const sidebarTriggerLabelClassName = 'sr-only'

export const sidebarRailClassName =
  'absolute inset-y-0 z-20 hidden w-4 transition-all ease-linear group-data-[side=start]:-end-4 group-data-[side=end]:start-0 after:absolute after:inset-y-0 after:start-1/2 after:w-[2px] hover:after:bg-sidebar-border focus-visible:after:bg-sidebar-ring sm:flex ltr:-translate-x-1/2 rtl:-translate-x-1/2 in-data-[side=start]:cursor-w-resize in-data-[side=end]:cursor-e-resize [[data-side=start][data-closed]_&]:cursor-e-resize [[data-side=end][data-closed]_&]:cursor-w-resize group-data-[collapsed=hidden]:translate-x-0 group-data-[collapsed=hidden]:after:left-full hover:group-data-[collapsed=hidden]:bg-sidebar [[data-side=start][data-collapsed=hidden]_&]:-end-2 [[data-side=end][data-collapsed=hidden]_&]:-start-2 group-data-drawer:hidden'

export const sidebarInsetClassName =
  'relative flex w-full flex-1 flex-col bg-background md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ms-0 md:peer-data-[variant=inset]:rounded-xl md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-closed:ms-2'

export const sidebarInputClassName = 'h-8 w-full bg-background shadow-none'

export const sidebarHeaderClassName = 'flex flex-col gap-2 p-2'

export const sidebarFooterClassName = 'flex flex-col gap-2 p-2'

export const sidebarSeparatorClassName = 'mx-2 w-auto bg-sidebar-border'

export const sidebarContentClassName =
  '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsed=rail]:overflow-hidden'

/** The navigation landmark around the groups: the Content's column, one level down. */
export const sidebarNavClassName = 'flex flex-col gap-2'

export const sidebarGroupClassName = 'relative flex w-full min-w-0 flex-col p-2'

export const sidebarGroupLabelClassName =
  'flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium text-sidebar-foreground/70 ring-sidebar-ring outline-hidden transition-[margin,opacity] duration-200 ease-linear group-data-[collapsed=rail]:-mt-8 group-data-[collapsed=rail]:opacity-0 focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0'

export const sidebarGroupActionClassName =
  'absolute end-3 top-3.5 flex aspect-square w-5 items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-transform group-data-[collapsed=rail]:hidden after:absolute after:-inset-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0'

/** The button that shows and hides a group's items; its chevron turns while they show. */
export const sidebarGroupTriggerClassName =
  'absolute end-3 top-3.5 flex aspect-square w-5 items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-transform group-data-[collapsed=rail]:hidden after:absolute after:-inset-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 aria-expanded:rotate-180 md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0'

export const sidebarGroupContentClassName = 'w-full text-sm'

export const sidebarMenuClassName = 'flex w-full min-w-0 flex-col gap-1'

export const sidebarMenuItemClassName = 'group/menu-item relative'

export const sidebarMenuButtonVariants = cva(
  'peer/menu-button group/menu-button flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-start text-sm ring-sidebar-ring outline-hidden transition-[width,height,padding] group-has-data-[sidebar=menu-action]/menu-item:pe-8 group-data-[collapsed=rail]:size-8! group-data-[collapsed=rail]:p-2! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&>span:last-child]:truncate',
  {
    variants: {
      variant: {
        default: 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        outline:
          'bg-background shadow-[0_0_0_1px_var(--sidebar-border)] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_var(--sidebar-accent)]',
      },
      size: {
        default: 'h-8 text-sm',
        sm: 'h-7 text-xs',
        lg: 'h-12 text-sm group-data-[collapsed=rail]:p-0!',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export const sidebarMenuActionClassName =
  'absolute end-1 top-1.5 flex aspect-square w-5 items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-transform group-data-[collapsed=rail]:hidden peer-hover/menu-button:text-sidebar-accent-foreground peer-data-[size=default]/menu-button:top-1.5 peer-data-[size=lg]/menu-button:top-2.5 peer-data-[size=sm]/menu-button:top-1 after:absolute after:-inset-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0'

/** `showOnHover`: the action shows while its menu item is hovered or focused. */
export const sidebarMenuActionHoverClassName =
  'group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 peer-data-active/menu-button:text-sidebar-accent-foreground aria-expanded:opacity-100 md:opacity-0'

export const sidebarMenuBadgeClassName =
  'pointer-events-none absolute end-1 flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-xs font-medium text-sidebar-foreground tabular-nums select-none group-data-[collapsed=rail]:hidden peer-hover/menu-button:text-sidebar-accent-foreground peer-data-[size=default]/menu-button:top-1.5 peer-data-[size=lg]/menu-button:top-2.5 peer-data-[size=sm]/menu-button:top-1 peer-data-active/menu-button:text-sidebar-accent-foreground'

export const sidebarMenuSkeletonClassName = 'flex h-8 items-center gap-2 rounded-md px-2'

export const sidebarMenuSkeletonIconClassName = 'size-4 rounded-md'

/** base-vega picks a random width from 50% to 90%; here `--skeleton-width` sets it. */
export const sidebarMenuSkeletonTextClassName = 'h-4 max-w-[var(--skeleton-width,70%)] flex-1'

/**
 * The nested list. Hidden in the rail, except in a submenu's flyout, which the rail shows beside
 * itself: there it sheds its indent and rule.
 */
export const sidebarMenuSubClassName =
  'mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-s border-sidebar-border px-2.5 py-0.5 group-data-[collapsed=rail]:hidden in-data-flyout:m-0 in-data-flyout:flex in-data-flyout:translate-x-0 in-data-flyout:border-0 in-data-flyout:p-0'

export const sidebarMenuSubItemClassName = 'group/menu-sub-item relative'

export const sidebarMenuSubButtonClassName =
  'flex h-7 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-md px-2 text-sidebar-foreground ring-sidebar-ring outline-hidden in-data-flyout:translate-x-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[size=md]:text-sm data-[size=sm]:text-xs data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-sidebar-accent-foreground'

/**
 * A submenu: in line under its item while the sidebar is expanded, a popup beside the rail
 * (`--sidebar-flyout-top` and `--sidebar-flyout-left` place it) while it is the rail.
 */
export const sidebarSubmenuClassName =
  'data-flyout:fixed data-flyout:top-(--sidebar-flyout-top) data-flyout:left-(--sidebar-flyout-left) data-flyout:z-50 data-flyout:min-w-44 data-flyout:rounded-md data-flyout:border data-flyout:bg-popover data-flyout:p-1 data-flyout:text-popover-foreground data-flyout:shadow-md rtl:data-flyout:-translate-x-full'

/** The chevron of a submenu's trigger; it turns while the submenu shows. */
export const sidebarSubmenuChevronClassName =
  'ms-auto transition-transform group-aria-expanded/menu-button:rotate-90 group-data-[collapsed=rail]:hidden rtl:rotate-180 rtl:group-aria-expanded/menu-button:rotate-90'

export const sidebarResizeHandleClassName =
  'absolute inset-y-0 z-20 w-3 cursor-col-resize touch-none data-[side=start]:end-0 data-[side=end]:start-0 focus-visible:ring-2 focus-visible:ring-ring'

export const sidebarSwipeAreaClassName =
  'fixed inset-y-0 z-20 w-6 touch-pan-y data-[side=start]:start-0 data-[side=end]:end-0'
