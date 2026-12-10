import { createContext, Match, merge, omit, Show, Switch, useContext } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-solid/collapsible'
import type { CollapsibleRootProps, CollapsibleTriggerProps } from '@hamur/ui-solid/collapsible'
import { Dialog as SheetPrimitive } from '@hamur/ui-solid/dialog'
import type { DialogTriggerProps } from '@hamur/ui-solid/dialog'
import { useMediaQuery } from '@hamur/ui-solid/unstable-use-media-query'
import { useRender } from '@hamur/ui-solid/use-render'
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

// shadcn's context, getters over the Collapsible's state and the media query; no state of its own.
const SidebarContext = createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = useContext(SidebarContext)
  if (!context) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their open state from it. ' +
        'Wrap the sidebar and its trigger in <SidebarProvider>.',
    )
  }

  return context
}

// The provider's children are the Collapsible root's function child, so the context reads the
// root's state; the root's `render` gets its children already created, outside the context.
function SidebarProvider(
  props: Omit<CollapsibleRootProps, 'children' | 'class' | 'className' | 'render' | 'style'> & {
    children?: JSX.Element
    class?: string
    style?: JSX.CSSProperties
  },
) {
  const isMobile = useMediaQuery(SIDEBAR_MOBILE_QUERY)
  const rest = omit(props, 'children', 'defaultOpen', 'class', 'style')

  return (
    <CollapsiblePrimitive.Root
      data-slot="sidebar-wrapper"
      defaultOpen={props.defaultOpen ?? true}
      style={{
        '--sidebar-width': SIDEBAR_WIDTH,
        '--sidebar-width-icon': SIDEBAR_WIDTH_ICON,
        ...props.style,
      }}
      class={cn(sidebarWrapperClassName, props.class)}
      {...rest}
    >
      {(rootState) => (
        <SidebarContext
          value={{
            get state() {
              return rootState.open ? 'expanded' : 'collapsed'
            },
            get open() {
              return rootState.open
            },
            get isMobile() {
              return isMobile()
            },
          }}
        >
          {props.children}
        </SidebarContext>
      )}
    </CollapsiblePrimitive.Root>
  )
}

function Sidebar(
  props: ComponentProps<'div'> & {
    side?: 'left' | 'right'
    variant?: 'sidebar' | 'floating' | 'inset'
    collapsible?: 'offcanvas' | 'icon' | 'none'
  },
) {
  const sidebar = useSidebar()
  const rest = omit(props, 'side', 'variant', 'collapsible', 'class', 'children', 'dir')
  const side = () => props.side ?? 'left'
  const variant = () => props.variant ?? 'sidebar'
  const collapsible = () => props.collapsible ?? 'offcanvas'
  const floating = () => variant() === 'floating' || variant() === 'inset'

  return (
    <Switch
      fallback={
        <div
          class={sidebarDesktopClassName}
          data-state={sidebar.state}
          data-collapsible={sidebar.state === 'collapsed' ? collapsible() : ''}
          data-variant={variant()}
          data-side={side()}
          data-slot="sidebar"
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
            data-side={side()}
            class={cn(
              sidebarContainerClassName,
              floating() ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
              props.class,
            )}
            {...rest}
          >
            <div data-sidebar="sidebar" data-slot="sidebar-inner" class={sidebarInnerClassName}>
              {props.children}
            </div>
          </div>
        </div>
      }
    >
      <Match when={collapsible() === 'none'}>
        <div data-slot="sidebar" class={cn(sidebarClassName, props.class)} {...rest}>
          {props.children}
        </div>
      </Match>
      <Match when={sidebar.isMobile}>
        <Sheet handle={sidebarSheet}>
          <SheetContent
            dir={props.dir}
            data-sidebar="sidebar"
            data-slot="sidebar"
            data-mobile="true"
            class={sidebarMobileClassName}
            style={{ '--sidebar-width': SIDEBAR_WIDTH_MOBILE }}
            side={side()}
          >
            <SheetHeader class={sidebarMobileHeaderClassName}>
              <SheetTitle>Sidebar</SheetTitle>
              <SheetDescription>Displays the mobile sidebar.</SheetDescription>
            </SheetHeader>
            <div class={sidebarMobileInnerClassName}>{props.children}</div>
          </SheetContent>
        </Sheet>
      </Match>
    </Switch>
  )
}

// lucide's `PanelLeft`, inline and hidden from assistive technology (10 · As built, BN-319).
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

// The trigger's icon and its screen-reader label.
function SidebarTriggerLabel() {
  return (
    <>
      <PanelLeftIcon class={sidebarTriggerIconClassName} />
      <span class={sidebarTriggerLabelClassName}>Toggle Sidebar</span>
    </>
  )
}

// Toggles the Collapsible on desktop and opens the mobile sheet below the breakpoint. The trigger
// part takes the attributes (so handlers chain with its own) and renders the Button item, which
// takes `variant`, `size` and an app's `render`.
function SidebarTrigger(props: ComponentProps<typeof Button>) {
  const sidebar = useSidebar()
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
    <Show
      when={sidebar.isMobile}
      fallback={
        <CollapsiblePrimitive.Trigger
          data-sidebar="trigger"
          data-slot="sidebar-trigger"
          class={cn(props.class)}
          {...(rest as CollapsibleTriggerProps)}
          render={button}
        >
          <SidebarTriggerLabel />
        </CollapsiblePrimitive.Trigger>
      }
    >
      <SheetTrigger
        handle={sidebarSheet}
        data-sidebar="trigger"
        data-slot="sidebar-trigger"
        class={cn(props.class)}
        {...(rest as DialogTriggerProps)}
        render={button}
      >
        <SidebarTriggerLabel />
      </SheetTrigger>
    </Show>
  )
}

function SidebarRail(props: ComponentProps<'button'>) {
  const sidebar = useSidebar()
  const rest = omit(props, 'class')
  const rail = {
    'data-sidebar': 'rail',
    'data-slot': 'sidebar-rail',
    'aria-label': 'Toggle Sidebar',
    tabIndex: -1,
    title: 'Toggle Sidebar',
  }

  return (
    <Show
      when={sidebar.isMobile}
      fallback={
        <CollapsiblePrimitive.Trigger
          {...rail}
          class={cn(sidebarRailClassName, props.class)}
          {...(rest as CollapsibleTriggerProps)}
        />
      }
    >
      <SheetTrigger
        handle={sidebarSheet}
        {...rail}
        class={cn(sidebarRailClassName, props.class)}
        {...(rest as DialogTriggerProps)}
      />
    </Show>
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

function SidebarHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      class={cn(sidebarHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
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

function SidebarContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      class={cn(sidebarContentClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      class={cn(sidebarGroupClassName, props.class)}
      {...rest}
    />
  )
}

type PartState = { slot: string; sidebar: string }

/** A `useRender` part's props: the element's attributes, with `render` and `ref` for `useRender`. */
type RenderPartProps<Tag extends 'a' | 'button' | 'div', State, Element extends HTMLElement> = Omit<
  ComponentProps<Tag>,
  'ref'
> &
  Pick<useRender.Parameters<State, Element, undefined>, 'ref' | 'render'>

function SidebarGroupLabel(props: RenderPartProps<'div', PartState, HTMLDivElement>) {
  const rest = omit(props, 'class', 'render', 'ref')
  return useRender({
    defaultTagName: 'div',
    props: merge(rest, {
      get class() {
        return cn(sidebarGroupLabelClassName, props.class)
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: { slot: 'sidebar-group-label', sidebar: 'group-label' },
  })
}

function SidebarGroupAction(props: RenderPartProps<'button', PartState, HTMLButtonElement>) {
  const rest = omit(props, 'class', 'render', 'ref')
  return useRender({
    defaultTagName: 'button',
    props: merge(rest, {
      get class() {
        return cn(sidebarGroupActionClassName, props.class)
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: { slot: 'sidebar-group-action', sidebar: 'group-action' },
  })
}

function SidebarGroupContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      class={cn(sidebarGroupContentClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenu(props: ComponentProps<'ul'>) {
  const rest = omit(props, 'class')
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      class={cn(sidebarMenuClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenuItem(props: ComponentProps<'li'>) {
  const rest = omit(props, 'class')
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      class={cn(sidebarMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

// With `tooltip`, the button is a Tooltip's trigger whose popup is hidden unless the sidebar is
// collapsed on desktop, as in base-vega.
// `render` gets the menu button's state, or the tooltip trigger's with `tooltip`, so its state is
// typed as an object.
function SidebarMenuButton(
  props: RenderPartProps<'button', object, HTMLButtonElement> & {
    isActive?: boolean
    tooltip?: string | ComponentProps<typeof TooltipContent>
  } & VariantProps<typeof sidebarMenuButtonVariants>,
) {
  const sidebar = useSidebar()
  const rest = omit(props, 'class', 'render', 'ref', 'isActive', 'variant', 'size', 'tooltip')
  // The tooltip's trigger renders the app's `render` (or its button) with the part's props.
  const asTooltipTrigger = (triggerProps: Record<string, any>) => (
    <TooltipTrigger render={props.render} {...triggerProps} />
  )
  const button = () =>
    useRender({
      defaultTagName: 'button',
      props: merge(rest, {
        get class() {
          return cn(
            sidebarMenuButtonVariants({
              variant: props.variant ?? 'default',
              size: props.size ?? 'default',
            }),
            props.class,
          )
        },
      }),
      get render() {
        return props.tooltip ? asTooltipTrigger : props.render
      },
      get ref() {
        return props.ref
      },
      state: {
        slot: 'sidebar-menu-button',
        sidebar: 'menu-button',
        get size() {
          return props.size ?? 'default'
        },
        get active() {
          return props.isActive ?? false
        },
      },
    })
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

function SidebarMenuAction(
  props: RenderPartProps<'button', PartState, HTMLButtonElement> & {
    showOnHover?: boolean
  },
) {
  const rest = omit(props, 'class', 'render', 'ref', 'showOnHover')
  return useRender({
    defaultTagName: 'button',
    props: merge(rest, {
      get class() {
        return cn(
          sidebarMenuActionClassName,
          (props.showOnHover ?? false) && sidebarMenuActionHoverClassName,
          props.class,
        )
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: { slot: 'sidebar-menu-action', sidebar: 'menu-action' },
  })
}

function SidebarMenuBadge(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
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

function SidebarMenuSub(props: ComponentProps<'ul'>) {
  const rest = omit(props, 'class')
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      class={cn(sidebarMenuSubClassName, props.class)}
      {...rest}
    />
  )
}

function SidebarMenuSubItem(props: ComponentProps<'li'>) {
  const rest = omit(props, 'class')
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      class={cn(sidebarMenuSubItemClassName, props.class)}
      {...rest}
    />
  )
}

type SidebarMenuSubButtonState = PartState & { size: 'sm' | 'md'; active: boolean }

function SidebarMenuSubButton(
  props: RenderPartProps<'a', SidebarMenuSubButtonState, HTMLAnchorElement> & {
    size?: 'sm' | 'md'
    isActive?: boolean
  },
) {
  const rest = omit(props, 'class', 'render', 'ref', 'size', 'isActive')
  return useRender({
    defaultTagName: 'a',
    props: merge(rest, {
      get class() {
        return cn(sidebarMenuSubButtonClassName, props.class)
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: {
      slot: 'sidebar-menu-sub-button',
      sidebar: 'menu-sub-button',
      get size() {
        return props.size ?? 'md'
      },
      get active() {
        return props.isActive ?? false
      },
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
