import { omit } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-solid/navigation-menu'
import type {
  NavigationMenuContentProps,
  NavigationMenuIconProps,
  NavigationMenuItemProps,
  NavigationMenuLinkProps,
  NavigationMenuListProps,
  NavigationMenuPositionerProps,
  NavigationMenuRootProps,
  NavigationMenuTriggerProps,
} from '@hamur/ui-solid/navigation-menu'
import {
  navigationMenuClassName,
  navigationMenuContentClassName,
  navigationMenuIndicatorArrowClassName,
  navigationMenuIndicatorClassName,
  navigationMenuItemClassName,
  navigationMenuLinkClassName,
  navigationMenuListClassName,
  navigationMenuPopupClassName,
  navigationMenuPositionerClassName,
  navigationMenuTriggerClassName,
  navigationMenuTriggerIconClassName,
  navigationMenuTriggerStyle,
  navigationMenuViewportClassName,
} from '../styles/navigation-menu.ts'
import { cn } from '../styles/utils.ts'

// lucide's `ChevronDown`, inline and hidden from assistive technology (10 · As built, BN-309).
function ChevronDownIcon(props: ComponentProps<'svg'>) {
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
      {...props}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

// The root's and the trigger's children go in beside the positioner and the chevron, so they are
// elements, not functions of the part's state.
function NavigationMenu(
  props: Omit<NavigationMenuRootProps, 'children'> & {
    children?: JSX.Element
  } & Pick<NavigationMenuPositionerProps, 'align'> & {
      positionerProps?: Pick<
        NavigationMenuPositionerProps,
        | 'anchor'
        | 'positionMethod'
        | 'collisionBoundary'
        | 'collisionPadding'
        | 'sticky'
        | 'arrowPadding'
        | 'disableAnchorTracking'
        | 'collisionAvoidance'
      >
    },
) {
  const rest = omit(props, 'positionerProps', 'class', 'children', 'align')
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      class={cn(navigationMenuClassName, props.class)}
      {...rest}
    >
      {props.children}
      <NavigationMenuPositioner align={props.align ?? 'start'} {...props.positionerProps} />
    </NavigationMenuPrimitive.Root>
  )
}

function NavigationMenuList(props: NavigationMenuListProps) {
  const rest = omit(props, 'class')
  return (
    <NavigationMenuPrimitive.List
      data-slot="navigation-menu-list"
      class={cn(navigationMenuListClassName, props.class)}
      {...rest}
    />
  )
}

function NavigationMenuItem(props: NavigationMenuItemProps) {
  const rest = omit(props, 'class')
  return (
    <NavigationMenuPrimitive.Item
      data-slot="navigation-menu-item"
      class={cn(navigationMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

function NavigationMenuTrigger(
  props: Omit<NavigationMenuTriggerProps, 'children'> & { children?: JSX.Element },
) {
  const rest = omit(props, 'class', 'children')
  return (
    <NavigationMenuPrimitive.Trigger
      data-slot="navigation-menu-trigger"
      class={cn(navigationMenuTriggerStyle(), navigationMenuTriggerClassName, props.class)}
      {...rest}
    >
      {props.children} <ChevronDownIcon class={navigationMenuTriggerIconClassName} />
    </NavigationMenuPrimitive.Trigger>
  )
}

function NavigationMenuContent(props: NavigationMenuContentProps) {
  const rest = omit(props, 'class')
  return (
    <NavigationMenuPrimitive.Content
      data-slot="navigation-menu-content"
      class={cn(navigationMenuContentClassName, props.class)}
      {...rest}
    />
  )
}

function NavigationMenuPositioner(props: NavigationMenuPositionerProps) {
  const rest = omit(props, 'class', 'side', 'sideOffset', 'align', 'alignOffset')
  return (
    <NavigationMenuPrimitive.Portal>
      <NavigationMenuPrimitive.Positioner
        side={props.side ?? 'bottom'}
        sideOffset={props.sideOffset ?? 8}
        align={props.align ?? 'start'}
        alignOffset={props.alignOffset ?? 0}
        class={cn(navigationMenuPositionerClassName, props.class)}
        {...rest}
      >
        <NavigationMenuPrimitive.Popup class={navigationMenuPopupClassName}>
          <NavigationMenuPrimitive.Viewport class={navigationMenuViewportClassName} />
        </NavigationMenuPrimitive.Popup>
      </NavigationMenuPrimitive.Positioner>
    </NavigationMenuPrimitive.Portal>
  )
}

function NavigationMenuLink(props: NavigationMenuLinkProps) {
  const rest = omit(props, 'class')
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-link"
      class={cn(navigationMenuLinkClassName, props.class)}
      {...rest}
    />
  )
}

function NavigationMenuIndicator(props: Omit<NavigationMenuIconProps, 'children'>) {
  const rest = omit(props, 'class')
  return (
    <NavigationMenuPrimitive.Icon
      data-slot="navigation-menu-indicator"
      class={cn(navigationMenuIndicatorClassName, props.class)}
      {...rest}
    >
      <div class={navigationMenuIndicatorArrowClassName} />
    </NavigationMenuPrimitive.Icon>
  )
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuPositioner,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
}
