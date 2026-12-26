import { omit } from 'solid-js'
import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-solid/bottom-navigation'
import {
  type BottomNavigationRootProps,
  type BottomNavigationListProps,
  type BottomNavigationItemProps,
  type BottomNavigationLinkProps,
  type BottomNavigationIconProps,
  type BottomNavigationLabelProps,
  type BottomNavigationBadgeProps,
} from '@hamur/ui-solid/bottom-navigation'
import {
  bottomNavigationClassName,
  bottomNavigationListClassName,
  bottomNavigationItemClassName,
  bottomNavigationLinkClassName,
  bottomNavigationIconClassName,
  bottomNavigationLabelClassName,
  bottomNavigationBadgeClassName,
} from '../styles/bottom-navigation.ts'
import { cn } from '../styles/utils.ts'

function BottomNavigation(props: BottomNavigationRootProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.Root
      data-slot="bottom-navigation"
      class={cn(bottomNavigationClassName, props.class)}
      {...rest}
    />
  )
}

function BottomNavigationList(props: BottomNavigationListProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.List
      data-slot="bottom-navigation-list"
      class={cn(bottomNavigationListClassName, props.class)}
      {...rest}
    />
  )
}

function BottomNavigationItem(props: BottomNavigationItemProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.Item
      data-slot="bottom-navigation-item"
      class={cn(bottomNavigationItemClassName, props.class)}
      {...rest}
    />
  )
}

function BottomNavigationLink(props: BottomNavigationLinkProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.Link
      data-slot="bottom-navigation-item-link"
      class={cn(bottomNavigationLinkClassName, props.class)}
      {...rest}
    />
  )
}

function BottomNavigationIcon(props: BottomNavigationIconProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.Icon
      data-slot="bottom-navigation-item-icon"
      class={cn(bottomNavigationIconClassName, props.class)}
      {...rest}
    />
  )
}

function BottomNavigationLabel(props: BottomNavigationLabelProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.Label
      data-slot="bottom-navigation-item-label"
      class={cn(bottomNavigationLabelClassName, props.class)}
      {...rest}
    />
  )
}

function BottomNavigationBadge(props: BottomNavigationBadgeProps) {
  const rest = omit(props, 'class')
  return (
    <BottomNavigationPrimitive.Badge
      data-slot="bottom-navigation-item-badge"
      class={cn(bottomNavigationBadgeClassName, props.class)}
      {...rest}
    />
  )
}

export {
  BottomNavigation,
  BottomNavigationList,
  BottomNavigationItem,
  BottomNavigationLink,
  BottomNavigationIcon,
  BottomNavigationLabel,
  BottomNavigationBadge,
}
