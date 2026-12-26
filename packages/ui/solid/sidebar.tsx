import { createContext, merge, omit, Show, useContext } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-solid/sidebar'
import type {
  SidebarContentProps,
  SidebarFooterProps,
  SidebarGroupActionProps,
  SidebarGroupContentProps,
  SidebarGroupLabelProps,
  SidebarGroupProps,
  SidebarGroupTriggerProps,
  SidebarHeaderProps,
  SidebarMenuActionProps,
  SidebarMenuBadgeProps,
  SidebarMenuButtonProps,
  SidebarMenuItemProps,
  SidebarMenuProps,
  SidebarNavProps,
  SidebarPanelProps,
  SidebarRootProps,
  SidebarSubmenuProps,
  SidebarSubmenuTriggerProps,
  SidebarTriggerProps,
} from '@hamur/ui-solid/sidebar'
import type { VariantProps } from 'class-variance-authority'
import {
  sidebarClassName,
  sidebarCloseClassName,
  sidebarContainerClassName,
  sidebarContainerFloatingClassName,
  sidebarContainerSidebarClassName,
  sidebarContentClassName,
  sidebarFooterClassName,
  sidebarGapClassName,
  sidebarGapFloatingClassName,
  sidebarGapSidebarClassName,
  sidebarGroupActionClassName,
  sidebarGroupClassName,
  sidebarGroupContentClassName,
  sidebarGroupLabelClassName,
  sidebarGroupTriggerClassName,
  sidebarHeaderClassName,
  sidebarInnerClassName,
  sidebarInputClassName,
  sidebarInsetClassName,
  sidebarMenuActionClassName,
  sidebarMenuActionHoverClassName,
  sidebarMenuBadgeClassName,
  sidebarMenuButtonVariants,
  sidebarMenuClassName,
  sidebarMenuItemClassName,
  sidebarMenuSkeletonClassName,
  sidebarMenuSkeletonIconClassName,
  sidebarMenuSkeletonTextClassName,
  sidebarMenuSubButtonClassName,
  sidebarMenuSubClassName,
  sidebarMenuSubItemClassName,
  sidebarNavClassName,
  sidebarPanelClassName,
  sidebarRailClassName,
  sidebarSeparatorClassName,
  sidebarSubmenuChevronClassName,
  sidebarSubmenuClassName,
  sidebarTriggerIconClassName,
  sidebarWrapperClassName,
  sidebarResizeHandleClassName,
  sidebarSwipeAreaClassName,
} from '../styles/sidebar.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'
import { Input } from './input.tsx'
import { Separator } from './separator.tsx'
import { Skeleton } from './skeleton.tsx'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip.tsx'

// shadcn's SidebarProvider keeps `open` and `openMobile` in state, writes a cookie, listens for ⌘B
// and runs a media query. Here the headless Sidebar owns all of it: the provider is its Root
// (`open`, `drawerOpen`, `drawerQuery`, `shortcut`, `storageKey`, `width` and the rest pass
// through), `Sidebar` its Panel, `SidebarTrigger` and `SidebarRail` its Triggers, and
// `useSidebar` reads the Root's state.

type SidebarSide = 'left' | 'right' | 'start' | 'end'

const SIDEBAR_WIDTH_ICON = '3rem'

type SidebarContextProps = {
  state: 'expanded' | 'collapsed'
  open: boolean
  openMobile: boolean
  isMobile: boolean
}

// Getters over the Root's state; no state of its own.
const SidebarContext = createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = useContext(SidebarContext)
  if (!context) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their state from it. ' +
        'Wrap the sidebar and its trigger in <SidebarProvider>.',
    )
  }

  return context
}

// The provider's children are the Root's function child, so the context reads the Root's state.
function SidebarProvider(
  props: Omit<
    SidebarRootProps,
    'children' | 'class' | 'className' | 'collapsedTo' | 'render' | 'side' | 'style'
  > & {
    children?: JSX.Element
    class?: string
    style?: JSX.CSSProperties
    side?: SidebarSide
    collapsible?: 'offcanvas' | 'icon'
  },
) {
  const rest = omit(props, 'children', 'class', 'style', 'side', 'collapsible', 'labels')

  return (
    <SidebarPrimitive.Root
      data-slot="sidebar-wrapper"
      side={props.side === 'right' || props.side === 'end' ? 'end' : 'start'}
      collapsedTo={props.collapsible === 'icon' ? 'rail' : 'hidden'}
      labels={merge({ trigger: 'Toggle Sidebar' }, props.labels)}
      style={{ '--sidebar-width-icon': SIDEBAR_WIDTH_ICON, ...props.style }}
      class={cn(sidebarWrapperClassName, props.class)}
      {...rest}
    >
      {(rootState) => (
        <SidebarContext
          value={{
            get state() {
              return !rootState.drawer && !rootState.open ? 'collapsed' : 'expanded'
            },
            get open() {
              return !rootState.drawer && rootState.open
            },
            get openMobile() {
              return rootState.drawer && rootState.open
            },
            get isMobile() {
              return rootState.drawer
            },
          }}
        >
          {props.children}
        </SidebarContext>
      )}
    </SidebarPrimitive.Root>
  )
}

function CloseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

function PanelLeftIcon(props: { class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={props.class}
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
  )
}

function ChevronRightIcon(props: { class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={props.class}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

// `collapsible="none"` is the plain column; `side` and `collapsible` (`offcanvas` or `icon`) are the
// provider's, since the Root decides what a closed sidebar shows.
function Sidebar(
  props: Omit<SidebarPanelProps, 'class'> &
    ComponentProps<'div'> & {
      variant?: 'sidebar' | 'floating' | 'inset'
      collapsible?: 'none'
    },
) {
  const rest = omit(props, 'variant', 'collapsible', 'class', 'children')
  const variant = () => props.variant ?? 'sidebar'
  const floating = () => variant() === 'floating' || variant() === 'inset'

  return (
    <Show
      when={props.collapsible !== 'none'}
      fallback={
        <div data-slot="sidebar" class={cn(sidebarClassName, props.class)} {...(rest as object)}>
          {props.children}
        </div>
      }
    >
      <SidebarPrimitive.Panel
        data-slot="sidebar-panel"
        data-variant={variant()}
        class={sidebarPanelClassName}
        {...(rest as SidebarPanelProps)}
      >
        {/* This is what handles the sidebar gap on desktop */}
        <div
          data-slot="sidebar-gap"
          class={cn(
            sidebarGapClassName,
            floating() ? sidebarGapFloatingClassName : sidebarGapSidebarClassName,
          )}
        />
        <div
          data-slot="sidebar-container"
          class={cn(
            sidebarContainerClassName,
            floating() ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
            props.class,
          )}
        >
          <div data-sidebar="sidebar" data-slot="sidebar-inner" class={sidebarInnerClassName}>
            {props.children}
          </div>
          <SidebarPrimitive.Close data-slot="sidebar-close" class={sidebarCloseClassName}>
            <CloseIcon />
          </SidebarPrimitive.Close>
        </div>
      </SidebarPrimitive.Panel>
    </Show>
  )
}

function SidebarTrigger(props: ComponentProps<typeof Button>) {
  const rest = omit(props, 'class', 'variant', 'size', 'render', 'children')
  const button = (buttonProps: Record<string, any>) => (
    <Button
      variant={props.variant ?? 'ghost'}
      size={props.size ?? 'icon-sm'}
      render={props.render}
      {...buttonProps}
    />
  )

  return (
    <SidebarPrimitive.Trigger
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      class={cn(props.class)}
      {...(rest as SidebarTriggerProps)}
      render={button}
    >
      <PanelLeftIcon class={sidebarTriggerIconClassName} />
    </SidebarPrimitive.Trigger>
  )
}

// A second Trigger on the sidebar's edge. In an `offcanvas` sidebar the closed Panel is inert, so
// the rail can only collapse it; put a `SidebarTrigger` outside to open it again.
function SidebarRail(props: ComponentProps<'button'>) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Trigger
      data-sidebar="rail"
      data-slot="sidebar-rail"
      tabindex={-1}
      title="Toggle Sidebar"
      class={cn(sidebarRailClassName, props.class)}
      {...(rest as SidebarTriggerProps)}
    />
  )
}

function SidebarInset(props: ComponentProps<'main'>) {
  const rest = omit(props, 'class')
  return <main data-slot="sidebar-inset" class={cn(sidebarInsetClassName, props.class)} {...rest} />
}

function SidebarInput(props: ComponentProps<typeof Input>) {
  const rest = omit(props, 'class')
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      class={cn(sidebarInputClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarHeader(props: SidebarHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Header
      data-slot="sidebar-header"
      data-sidebar="header"
      class={cn(sidebarHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarFooter(props: SidebarFooterProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Footer
      data-slot="sidebar-footer"
      data-sidebar="footer"
      class={cn(sidebarFooterClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarSeparator(props: ComponentProps<typeof Separator>) {
  const rest = omit(props, 'class')
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      class={cn(sidebarSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarContent(props: SidebarContentProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Content
      data-slot="sidebar-content"
      data-sidebar="content"
      class={cn(sidebarContentClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarNav(props: SidebarNavProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Nav
      data-slot="sidebar-nav"
      data-sidebar="nav"
      class={cn(sidebarNavClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarGroup(props: SidebarGroupProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Group
      data-slot="sidebar-group"
      data-sidebar="group"
      class={cn(sidebarGroupClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarGroupLabel(props: SidebarGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.GroupLabel
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      class={cn(sidebarGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarGroupAction(props: SidebarGroupActionProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.GroupAction
      data-slot="sidebar-group-action"
      data-sidebar="group-action"
      class={cn(sidebarGroupActionClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarGroupTrigger(props: SidebarGroupTriggerProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.GroupTrigger
      data-sidebar="group-trigger"
      class={cn(sidebarGroupTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarGroupContent(props: SidebarGroupContentProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.GroupContent
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      class={cn(sidebarGroupContentClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenu(props: SidebarMenuProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Menu
      data-slot="sidebar-menu"
      data-sidebar="menu"
      class={cn(sidebarMenuClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenuItem(props: SidebarMenuItemProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.MenuItem
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      class={cn(sidebarMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

// The part keeps the headless `data-slot` (`sidebar-menu-item-button`): the Nav's arrow keys and
// the focus moves find the items by it. `data-sidebar="menu-button"` is base-vega's name.
// With `tooltip`, the button is a Tooltip's trigger whose popup is hidden unless the sidebar is
// collapsed to its rail.
function SidebarMenuButton(
  props: Omit<SidebarMenuButtonProps, 'active'> &
    ComponentProps<'button'> & {
      isActive?: boolean
      tooltip?: string | ComponentProps<typeof TooltipContent>
    } & VariantProps<typeof sidebarMenuButtonVariants>,
) {
  const sidebar = useSidebar()
  const rest = omit(props, 'class', 'render', 'ref', 'isActive', 'variant', 'size', 'tooltip')
  const asTooltipTrigger = (triggerProps: Record<string, any>) => (
    <TooltipTrigger render={props.render as never} {...triggerProps} />
  )
  const asButton = (buttonProps: Record<string, any>) => <button type="button" {...buttonProps} />
  const button = () => (
    <SidebarPrimitive.MenuButton
      data-sidebar="menu-button"
      data-size={props.size ?? 'default'}
      active={props.isActive ?? false}
      render={(props.tooltip ? asTooltipTrigger : (props.render ?? asButton)) as never}
      class={cn(
        sidebarMenuButtonVariants({
          variant: props.variant ?? 'default',
          size: props.size ?? 'default',
        }),
        props.class,
      )}
      {...(rest as object)}
    />
  )
  const content = () =>
    typeof props.tooltip === 'string' ? { children: props.tooltip } : props.tooltip

  return (
    <Show when={props.tooltip} fallback={button()}>
      <Tooltip>
        {button()}
        <TooltipContent
          side="right"
          align="center"
          hidden={sidebar.state !== 'collapsed' || sidebar.isMobile}
          {...content()}
        />
      </Tooltip>
    </Show>
  )
}

function SidebarMenuAction(props: SidebarMenuActionProps & { showOnHover?: boolean }) {
  const rest = omit(props, 'class', 'showOnHover')
  return (
    <SidebarPrimitive.MenuAction
      data-sidebar="menu-action"
      class={cn(
        sidebarMenuActionClassName,
        (props.showOnHover ?? false) && sidebarMenuActionHoverClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function SidebarMenuBadge(props: SidebarMenuBadgeProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.MenuBadge
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      class={cn(sidebarMenuBadgeClassName, props.class)}
      {...rest}
    />
  )
}

// base-vega draws a random width from 50% to 90% in state; here `--skeleton-width` (in `style`)
// sets it, 70% by default.
function SidebarMenuSkeleton(
  props: ComponentProps<'div'> & {
    showIcon?: boolean
  },
) {
  const rest = omit(props, 'class', 'showIcon')
  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      class={cn(sidebarMenuSkeletonClassName, props.class)}
      {...rest}
    >
      <Show when={props.showIcon}>
        <Skeleton class={sidebarMenuSkeletonIconClassName} data-sidebar="menu-skeleton-icon" />
      </Show>
      <Skeleton class={sidebarMenuSkeletonTextClassName} data-sidebar="menu-skeleton-text" />
    </div>
  )
}

// A list nested under an item, always in line. `SidebarSubmenu` is the one that a
// `SidebarSubmenuTrigger` shows and hides, and that the rail shows as a flyout.
function SidebarMenuSub(props: SidebarMenuProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Menu
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      class={cn(sidebarMenuSubClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenuSubItem(props: SidebarMenuItemProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.MenuItem
      data-sidebar="menu-sub-item"
      class={cn(sidebarMenuSubItemClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenuSubButton(
  props: Omit<SidebarMenuButtonProps, 'active'> & {
    size?: 'sm' | 'md'
    isActive?: boolean
  },
) {
  const rest = omit(props, 'class', 'size', 'isActive')
  return (
    <SidebarPrimitive.MenuButton
      data-sidebar="menu-sub-button"
      data-size={props.size ?? 'md'}
      active={props.isActive ?? false}
      class={cn(sidebarMenuSubButtonClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarSubmenu(props: SidebarSubmenuProps) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.Submenu
      data-sidebar="submenu"
      class={cn(sidebarSubmenuClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarSubmenuTrigger(
  props: SidebarSubmenuTriggerProps & VariantProps<typeof sidebarMenuButtonVariants>,
) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SidebarPrimitive.SubmenuTrigger
      data-sidebar="submenu-trigger"
      data-size={props.size ?? 'default'}
      class={cn(
        sidebarMenuButtonVariants({
          variant: props.variant ?? 'default',
          size: props.size ?? 'default',
        }),
        props.class,
      )}
      {...rest}
    >
      {props.children}
      <ChevronRightIcon class={sidebarSubmenuChevronClassName} />
    </SidebarPrimitive.SubmenuTrigger>
  )
}

function SidebarResizeHandle(props: ComponentProps<typeof SidebarPrimitive.ResizeHandle>) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.ResizeHandle
      data-slot="sidebar-resize-handle"
      class={cn(sidebarResizeHandleClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarSwipeArea(props: ComponentProps<typeof SidebarPrimitive.SwipeArea>) {
  const rest = omit(props, 'class')
  return (
    <SidebarPrimitive.SwipeArea
      data-slot="sidebar-swipe-area"
      class={cn(sidebarSwipeAreaClassName, props.class)}
      {...rest}
    />
  )
}

export {
  SidebarSwipeArea,
  SidebarResizeHandle,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarGroupTrigger,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarNav,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarSubmenu,
  SidebarSubmenuTrigger,
  SidebarTrigger,
  useSidebar,
}
