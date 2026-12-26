'use client'

import * as React from 'react'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-react/sidebar'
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

// shadcn's SidebarProvider keeps `open` and `openMobile` in React state, writes a cookie, listens
// for ⌘B and runs a media query. Here the headless Sidebar owns all of it: the provider is its Root
// (`open`, `drawerOpen`, `drawerQuery`, `shortcut`, `storageKey`, `width` and the rest pass
// through), `Sidebar` its Panel, `SidebarTrigger` and `SidebarRail` its Triggers, and
// `useSidebar` reads the Root's state.

type Styled<P> = Omit<P, 'className'> & { className?: string }

type SidebarSide = 'left' | 'right' | 'start' | 'end'

const SIDEBAR_WIDTH_ICON = '3rem'

type SidebarContextProps = {
  state: 'expanded' | 'collapsed'
  open: boolean
  openMobile: boolean
  isMobile: boolean
}

const SidebarContext = React.createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their state from it. ' +
        'Wrap the sidebar and its trigger in <SidebarProvider>.',
    )
  }

  return context
}

function SidebarProvider({
  side = 'left',
  collapsible = 'offcanvas',
  labels,
  className,
  style,
  children,
  ...props
}: Omit<SidebarPrimitive.Root.Props, 'className' | 'collapsedTo' | 'render' | 'side' | 'style'> & {
  className?: string
  style?: React.CSSProperties
  side?: SidebarSide
  collapsible?: 'offcanvas' | 'icon'
}) {
  return (
    <SidebarPrimitive.Root
      data-slot="sidebar-wrapper"
      side={side === 'left' || side === 'start' ? 'start' : 'end'}
      collapsedTo={collapsible === 'icon' ? 'rail' : 'hidden'}
      labels={{ trigger: 'Toggle Sidebar', ...labels }}
      style={{ '--sidebar-width-icon': SIDEBAR_WIDTH_ICON, ...style } as React.CSSProperties}
      className={cn(sidebarWrapperClassName, className)}
      render={(wrapperProps, { open, drawer }) => (
        <SidebarContext.Provider
          value={{
            state: !drawer && !open ? 'collapsed' : 'expanded',
            open: !drawer && open,
            openMobile: drawer && open,
            isMobile: drawer,
          }}
        >
          <div {...wrapperProps} />
        </SidebarContext.Provider>
      )}
      {...props}
    >
      {children}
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
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

// `collapsible="none"` is the plain column; `side` and `collapsible` (`offcanvas` or `icon`) are the
// provider's, since the Root decides what a closed sidebar shows.
function Sidebar({
  variant = 'sidebar',
  collapsible,
  className,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  variant?: 'sidebar' | 'floating' | 'inset'
  collapsible?: 'none'
}) {
  if (collapsible === 'none') {
    return (
      <div data-slot="sidebar" className={cn(sidebarClassName, className)} {...props}>
        {children}
      </div>
    )
  }

  const floating = variant === 'floating' || variant === 'inset'

  return (
    <SidebarPrimitive.Panel
      data-slot="sidebar-panel"
      data-variant={variant}
      className={sidebarPanelClassName}
      {...props}
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          sidebarGapClassName,
          floating ? sidebarGapFloatingClassName : sidebarGapSidebarClassName,
        )}
      />
      <div
        data-slot="sidebar-container"
        className={cn(
          sidebarContainerClassName,
          floating ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
          className,
        )}
      >
        <div data-sidebar="sidebar" data-slot="sidebar-inner" className={sidebarInnerClassName}>
          {children}
        </div>
        <SidebarPrimitive.Close data-slot="sidebar-close" className={sidebarCloseClassName}>
          <CloseIcon />
        </SidebarPrimitive.Close>
      </div>
    </SidebarPrimitive.Panel>
  )
}

function PanelLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
  )
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function SidebarTrigger({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <SidebarPrimitive.Trigger
      data-slot="sidebar-trigger"
      render={
        <Button
          data-sidebar="trigger"
          data-slot="sidebar-trigger"
          variant="ghost"
          size="icon-sm"
          className={cn(className)}
          {...props}
        />
      }
    >
      <PanelLeftIcon className={sidebarTriggerIconClassName} />
    </SidebarPrimitive.Trigger>
  )
}

// A second Trigger on the sidebar's edge. In an `offcanvas` sidebar the closed Panel is inert, so
// the rail can only collapse it; put a `SidebarTrigger` outside to open it again.
function SidebarRail({ className, ...props }: React.ComponentProps<'button'>) {
  return (
    <SidebarPrimitive.Trigger
      data-slot="sidebar-rail"
      render={
        <button
          data-sidebar="rail"
          data-slot="sidebar-rail"
          tabIndex={-1}
          title="Toggle Sidebar"
          className={cn(sidebarRailClassName, className)}
          {...props}
        />
      }
    />
  )
}

function SidebarInset({ className, ...props }: React.ComponentProps<'main'>) {
  return (
    <main data-slot="sidebar-inset" className={cn(sidebarInsetClassName, className)} {...props} />
  )
}

function SidebarInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn(sidebarInputClassName, className)}
      {...props}
    />
  )
}

function SidebarHeader({ className, ...props }: Styled<SidebarPrimitive.Header.Props>) {
  return (
    <SidebarPrimitive.Header
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn(sidebarHeaderClassName, className)}
      {...props}
    />
  )
}

function SidebarFooter({ className, ...props }: Styled<SidebarPrimitive.Footer.Props>) {
  return (
    <SidebarPrimitive.Footer
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn(sidebarFooterClassName, className)}
      {...props}
    />
  )
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn(sidebarSeparatorClassName, className)}
      {...props}
    />
  )
}

function SidebarContent({ className, ...props }: Styled<SidebarPrimitive.Content.Props>) {
  return (
    <SidebarPrimitive.Content
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(sidebarContentClassName, className)}
      {...props}
    />
  )
}

function SidebarNav({ className, ...props }: Styled<SidebarPrimitive.Nav.Props>) {
  return (
    <SidebarPrimitive.Nav
      data-slot="sidebar-nav"
      data-sidebar="nav"
      className={cn(sidebarNavClassName, className)}
      {...props}
    />
  )
}

function SidebarGroup({ className, ...props }: Styled<SidebarPrimitive.Group.Props>) {
  return (
    <SidebarPrimitive.Group
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn(sidebarGroupClassName, className)}
      {...props}
    />
  )
}

function SidebarGroupLabel({ className, ...props }: Styled<SidebarPrimitive.GroupLabel.Props>) {
  return (
    <SidebarPrimitive.GroupLabel
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      className={cn(sidebarGroupLabelClassName, className)}
      {...props}
    />
  )
}

function SidebarGroupAction({ className, ...props }: Styled<SidebarPrimitive.GroupAction.Props>) {
  return (
    <SidebarPrimitive.GroupAction
      data-slot="sidebar-group-action"
      data-sidebar="group-action"
      className={cn(sidebarGroupActionClassName, className)}
      {...props}
    />
  )
}

function SidebarGroupTrigger({ className, ...props }: Styled<SidebarPrimitive.GroupTrigger.Props>) {
  return (
    <SidebarPrimitive.GroupTrigger
      data-sidebar="group-trigger"
      className={cn(sidebarGroupTriggerClassName, className)}
      {...props}
    />
  )
}

function SidebarGroupContent({ className, ...props }: Styled<SidebarPrimitive.GroupContent.Props>) {
  return (
    <SidebarPrimitive.GroupContent
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn(sidebarGroupContentClassName, className)}
      {...props}
    />
  )
}

function SidebarMenu({ className, ...props }: Styled<SidebarPrimitive.Menu.Props>) {
  return (
    <SidebarPrimitive.Menu
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn(sidebarMenuClassName, className)}
      {...props}
    />
  )
}

function SidebarMenuItem({ className, ...props }: Styled<SidebarPrimitive.MenuItem.Props>) {
  return (
    <SidebarPrimitive.MenuItem
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn(sidebarMenuItemClassName, className)}
      {...props}
    />
  )
}

// The part keeps the headless `data-slot` (`sidebar-menu-item-button`): the Nav's arrow keys and
// the focus moves find the items by it. `data-sidebar="menu-button"` is base-vega's name.
// With `tooltip`, the button is a Tooltip's trigger whose popup is hidden unless the sidebar is
// collapsed to its rail.
function SidebarMenuButton({
  render,
  isActive = false,
  variant = 'default',
  size = 'default',
  tooltip,
  className,
  ...props
}: Omit<SidebarPrimitive.MenuButton.Props, 'active' | 'className'> &
  React.ComponentProps<'button'> & {
    className?: string
    isActive?: boolean
    tooltip?: string | React.ComponentProps<typeof TooltipContent>
  } & VariantProps<typeof sidebarMenuButtonVariants>) {
  const { isMobile, state } = useSidebar()
  const button = (
    <SidebarPrimitive.MenuButton
      data-sidebar="menu-button"
      data-size={size}
      active={isActive}
      render={
        tooltip ? (
          <TooltipTrigger
            render={render as React.ComponentProps<typeof TooltipTrigger>['render']}
          />
        ) : (
          (render ?? <button type="button" />)
        )
      }
      className={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {...props}
    />
  )

  if (!tooltip) {
    return button
  }

  const content = typeof tooltip === 'string' ? { children: tooltip } : tooltip

  return (
    <Tooltip>
      {button}
      <TooltipContent
        side="right"
        align="center"
        hidden={state !== 'collapsed' || isMobile}
        {...content}
      />
    </Tooltip>
  )
}

function SidebarMenuAction({
  className,
  showOnHover = false,
  ...props
}: Styled<SidebarPrimitive.MenuAction.Props> & {
  showOnHover?: boolean
}) {
  return (
    <SidebarPrimitive.MenuAction
      data-sidebar="menu-action"
      className={cn(
        sidebarMenuActionClassName,
        showOnHover && sidebarMenuActionHoverClassName,
        className,
      )}
      {...props}
    />
  )
}

function SidebarMenuBadge({ className, ...props }: Styled<SidebarPrimitive.MenuBadge.Props>) {
  return (
    <SidebarPrimitive.MenuBadge
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(sidebarMenuBadgeClassName, className)}
      {...props}
    />
  )
}

// base-vega draws a random width from 50% to 90% in state; here `--skeleton-width` (in `style`)
// sets it, 70% by default.
function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<'div'> & {
  showIcon?: boolean
}) {
  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn(sidebarMenuSkeletonClassName, className)}
      {...props}
    >
      {showIcon && (
        <Skeleton className={sidebarMenuSkeletonIconClassName} data-sidebar="menu-skeleton-icon" />
      )}
      <Skeleton className={sidebarMenuSkeletonTextClassName} data-sidebar="menu-skeleton-text" />
    </div>
  )
}

// A list nested under an item, always in line. `SidebarSubmenu` is the one that a
// `SidebarSubmenuTrigger` shows and hides, and that the rail shows as a flyout.
function SidebarMenuSub({ className, ...props }: Styled<SidebarPrimitive.Menu.Props>) {
  return (
    <SidebarPrimitive.Menu
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(sidebarMenuSubClassName, className)}
      {...props}
    />
  )
}

function SidebarMenuSubItem({ className, ...props }: Styled<SidebarPrimitive.MenuItem.Props>) {
  return (
    <SidebarPrimitive.MenuItem
      data-sidebar="menu-sub-item"
      className={cn(sidebarMenuSubItemClassName, className)}
      {...props}
    />
  )
}

function SidebarMenuSubButton({
  render,
  size = 'md',
  isActive = false,
  className,
  ...props
}: Omit<SidebarPrimitive.MenuButton.Props, 'active' | 'className'> &
  React.ComponentProps<'a'> & {
    className?: string
    size?: 'sm' | 'md'
    isActive?: boolean
  }) {
  return (
    <SidebarPrimitive.MenuButton
      data-sidebar="menu-sub-button"
      data-size={size}
      active={isActive}
      render={render}
      className={cn(sidebarMenuSubButtonClassName, className)}
      {...props}
    />
  )
}

function SidebarSubmenu({ className, ...props }: Styled<SidebarPrimitive.Submenu.Props>) {
  return (
    <SidebarPrimitive.Submenu
      data-sidebar="submenu"
      className={cn(sidebarSubmenuClassName, className)}
      {...props}
    />
  )
}

function SidebarSubmenuTrigger({
  variant = 'default',
  size = 'default',
  className,
  children,
  ...props
}: Styled<SidebarPrimitive.SubmenuTrigger.Props> & VariantProps<typeof sidebarMenuButtonVariants>) {
  return (
    <SidebarPrimitive.SubmenuTrigger
      data-sidebar="submenu-trigger"
      data-size={size}
      className={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {...props}
    >
      {children}
      <ChevronRightIcon className={sidebarSubmenuChevronClassName} />
    </SidebarPrimitive.SubmenuTrigger>
  )
}

function SidebarResizeHandle({
  className,
  ...props
}: React.ComponentProps<typeof SidebarPrimitive.ResizeHandle>) {
  return (
    <SidebarPrimitive.ResizeHandle
      data-slot="sidebar-resize-handle"
      className={cn(sidebarResizeHandleClassName, className)}
      {...props}
    />
  )
}

function SidebarSwipeArea({
  className,
  ...props
}: React.ComponentProps<typeof SidebarPrimitive.SwipeArea>) {
  return (
    <SidebarPrimitive.SwipeArea
      data-slot="sidebar-swipe-area"
      className={cn(sidebarSwipeAreaClassName, className)}
      {...props}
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
