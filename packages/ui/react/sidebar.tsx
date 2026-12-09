'use client'

import * as React from 'react'
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-react/collapsible'
import { Dialog as SheetPrimitive } from '@hamur/ui-react/dialog'
import { mergeProps } from '@hamur/ui-react/merge-props'
import { useMediaQuery } from '@hamur/ui-react/unstable-use-media-query'
import { useRender } from '@hamur/ui-react/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  sidebarClassName,
  sidebarContainerClassName,
  sidebarContainerFloatingClassName,
  sidebarContainerSidebarClassName,
  sidebarContentClassName,
  sidebarDesktopClassName,
  sidebarFooterClassName,
  sidebarGapClassName,
  sidebarGapFloatingClassName,
  sidebarGapSidebarClassName,
  sidebarGroupActionClassName,
  sidebarGroupClassName,
  sidebarGroupContentClassName,
  sidebarGroupLabelClassName,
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
  sidebarMobileClassName,
  sidebarMobileHeaderClassName,
  sidebarMobileInnerClassName,
  sidebarRailClassName,
  sidebarSeparatorClassName,
  sidebarTriggerIconClassName,
  sidebarTriggerLabelClassName,
  sidebarWrapperClassName,
} from '../styles/sidebar.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'
import { Input } from './input.tsx'
import { Separator } from './separator.tsx'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet.tsx'
import { Skeleton } from './skeleton.tsx'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip.tsx'

// shadcn's SidebarProvider keeps `open` and `openMobile` in React state, writes a cookie, listens
// for ⌘B and runs a media query. Here the state lives in the parts the sidebar composes
// (10 · As built, BN-324): the desktop sidebar's open state is a Base UI Collapsible (the
// provider is its root, `SidebarTrigger` and `SidebarRail` its triggers), the mobile sheet's is a
// Base UI Dialog (the Sheet item) whose triggers reach it through a handle, and `isMobile` is Base
// UI's `useMediaQuery`. The cookie and the shortcut are left to the app.

const SIDEBAR_WIDTH = '16rem'
const SIDEBAR_WIDTH_MOBILE = '18rem'
const SIDEBAR_WIDTH_ICON = '3rem'
// shadcn's `use-mobile` breakpoint: below 768px.
const SIDEBAR_MOBILE_QUERY = '(max-width: 767px)'

// The mobile sheet's Base UI handle, module-level as toast's manager: `SidebarTrigger` and
// `SidebarRail` open the sheet that `Sidebar` renders below the breakpoint, wherever they are.
const sidebarSheet = SheetPrimitive.createHandle()

type SidebarContextProps = {
  state: 'expanded' | 'collapsed'
  open: boolean
  isMobile: boolean
}

// shadcn's context, read from the Collapsible's state and the media query; no state of its own.
const SidebarContext = React.createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their open state from it. ' +
        'Wrap the sidebar and its trigger in <SidebarProvider>.',
    )
  }

  return context
}

function SidebarProvider({
  defaultOpen = true,
  className,
  style,
  children,
  ...props
}: Omit<CollapsiblePrimitive.Root.Props, 'className' | 'render' | 'style'> & {
  className?: string
  style?: React.CSSProperties
}) {
  const isMobile = useMediaQuery(SIDEBAR_MOBILE_QUERY, {})

  return (
    <CollapsiblePrimitive.Root
      data-slot="sidebar-wrapper"
      defaultOpen={defaultOpen}
      style={
        {
          '--sidebar-width': SIDEBAR_WIDTH,
          '--sidebar-width-icon': SIDEBAR_WIDTH_ICON,
          ...style,
        } as React.CSSProperties
      }
      className={cn(sidebarWrapperClassName, className)}
      render={(wrapperProps, { open }) => (
        <SidebarContext.Provider value={{ state: open ? 'expanded' : 'collapsed', open, isMobile }}>
          <div {...wrapperProps} />
        </SidebarContext.Provider>
      )}
      {...props}
    >
      {children}
    </CollapsiblePrimitive.Root>
  )
}

function Sidebar({
  side = 'left',
  variant = 'sidebar',
  collapsible = 'offcanvas',
  className,
  children,
  dir,
  ...props
}: React.ComponentProps<'div'> & {
  side?: 'left' | 'right'
  variant?: 'sidebar' | 'floating' | 'inset'
  collapsible?: 'offcanvas' | 'icon' | 'none'
}) {
  const { isMobile, state } = useSidebar()

  if (collapsible === 'none') {
    return (
      <div data-slot="sidebar" className={cn(sidebarClassName, className)} {...props}>
        {children}
      </div>
    )
  }

  if (isMobile) {
    return (
      <Sheet handle={sidebarSheet}>
        <SheetContent
          dir={dir}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          className={sidebarMobileClassName}
          style={
            {
              '--sidebar-width': SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
          side={side}
        >
          <SheetHeader className={sidebarMobileHeaderClassName}>
            <SheetTitle>Sidebar</SheetTitle>
            <SheetDescription>Displays the mobile sidebar.</SheetDescription>
          </SheetHeader>
          <div className={sidebarMobileInnerClassName}>{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  const floating = variant === 'floating' || variant === 'inset'

  return (
    <div
      className={sidebarDesktopClassName}
      data-state={state}
      data-collapsible={state === 'collapsed' ? collapsible : ''}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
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
        data-side={side}
        className={cn(
          sidebarContainerClassName,
          floating ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
          className,
        )}
        {...props}
      >
        <div data-sidebar="sidebar" data-slot="sidebar-inner" className={sidebarInnerClassName}>
          {children}
        </div>
      </div>
    </div>
  )
}

// lucide's `PanelLeft`, inline and hidden from assistive technology (10 · As built, BN-319).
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

// Toggles the Collapsible on desktop and opens the mobile sheet below the breakpoint.
function SidebarTrigger({ className, ...props }: React.ComponentProps<typeof Button>) {
  const { isMobile } = useSidebar()
  const button = (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon-sm"
      className={cn(className)}
      {...props}
    />
  )
  const label = (
    <>
      <PanelLeftIcon className={sidebarTriggerIconClassName} />
      <span className={sidebarTriggerLabelClassName}>Toggle Sidebar</span>
    </>
  )

  return isMobile ? (
    <SheetTrigger handle={sidebarSheet} render={button}>
      {label}
    </SheetTrigger>
  ) : (
    <CollapsiblePrimitive.Trigger render={button}>{label}</CollapsiblePrimitive.Trigger>
  )
}

function SidebarRail({ className, ...props }: React.ComponentProps<'button'>) {
  const { isMobile } = useSidebar()
  const rail = (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label="Toggle Sidebar"
      tabIndex={-1}
      title="Toggle Sidebar"
      className={cn(sidebarRailClassName, className)}
      {...props}
    />
  )

  return isMobile ? (
    <SheetTrigger handle={sidebarSheet} render={rail} />
  ) : (
    <CollapsiblePrimitive.Trigger render={rail} />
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

function SidebarHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn(sidebarHeaderClassName, className)}
      {...props}
    />
  )
}

function SidebarFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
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

function SidebarContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(sidebarContentClassName, className)}
      {...props}
    />
  )
}

function SidebarGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn(sidebarGroupClassName, className)}
      {...props}
    />
  )
}

function SidebarGroupLabel({
  className,
  render,
  ...props
}: useRender.ComponentProps<'div'> & React.ComponentProps<'div'>) {
  return useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(
      {
        className: cn(sidebarGroupLabelClassName, className),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-group-label',
      sidebar: 'group-label',
    },
  })
}

function SidebarGroupAction({
  className,
  render,
  ...props
}: useRender.ComponentProps<'button'> & React.ComponentProps<'button'>) {
  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        className: cn(sidebarGroupActionClassName, className),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-group-action',
      sidebar: 'group-action',
    },
  })
}

function SidebarGroupContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn(sidebarGroupContentClassName, className)}
      {...props}
    />
  )
}

function SidebarMenu({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn(sidebarMenuClassName, className)}
      {...props}
    />
  )
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn(sidebarMenuItemClassName, className)}
      {...props}
    />
  )
}

// With `tooltip`, the button is a Tooltip's trigger whose popup is hidden unless the sidebar is
// collapsed on desktop, as in base-vega.
function SidebarMenuButton({
  render,
  isActive = false,
  variant = 'default',
  size = 'default',
  tooltip,
  className,
  ...props
}: useRender.ComponentProps<'button'> &
  React.ComponentProps<'button'> & {
    isActive?: boolean
    tooltip?: string | React.ComponentProps<typeof TooltipContent>
  } & VariantProps<typeof sidebarMenuButtonVariants>) {
  const { isMobile, state } = useSidebar()
  const comp = useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        className: cn(sidebarMenuButtonVariants({ variant, size }), className),
      },
      props,
    ),
    render: !tooltip ? render : <TooltipTrigger render={render} />,
    state: {
      slot: 'sidebar-menu-button',
      sidebar: 'menu-button',
      size,
      active: isActive,
    },
  })

  if (!tooltip) {
    return comp
  }

  const content = typeof tooltip === 'string' ? { children: tooltip } : tooltip

  return (
    <Tooltip>
      {comp}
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
  render,
  showOnHover = false,
  ...props
}: useRender.ComponentProps<'button'> &
  React.ComponentProps<'button'> & {
    showOnHover?: boolean
  }) {
  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        className: cn(
          sidebarMenuActionClassName,
          showOnHover && sidebarMenuActionHoverClassName,
          className,
        ),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-menu-action',
      sidebar: 'menu-action',
    },
  })
}

function SidebarMenuBadge({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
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

function SidebarMenuSub({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(sidebarMenuSubClassName, className)}
      {...props}
    />
  )
}

function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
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
}: useRender.ComponentProps<'a'> &
  React.ComponentProps<'a'> & {
    size?: 'sm' | 'md'
    isActive?: boolean
  }) {
  return useRender({
    defaultTagName: 'a',
    props: mergeProps<'a'>(
      {
        className: cn(sidebarMenuSubButtonClassName, className),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-menu-sub-button',
      sidebar: 'menu-sub-button',
      size,
      active: isActive,
    },
  })
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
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
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
}
