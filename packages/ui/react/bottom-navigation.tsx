'use client'

import { BottomNavigation as BottomNavigationPrimitive } from '@hamur/ui-react/bottom-navigation'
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

function BottomNavigation({ className, ...props }: BottomNavigationPrimitive.Root.Props) {
  return (
    <BottomNavigationPrimitive.Root
      data-slot="bottom-navigation"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationClassName, className(state))
          : cn(bottomNavigationClassName, className)
      }
      {...props}
    />
  )
}

function BottomNavigationList({ className, ...props }: BottomNavigationPrimitive.List.Props) {
  return (
    <BottomNavigationPrimitive.List
      data-slot="bottom-navigation-list"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationListClassName, className(state))
          : cn(bottomNavigationListClassName, className)
      }
      {...props}
    />
  )
}

function BottomNavigationItem({ className, ...props }: BottomNavigationPrimitive.Item.Props) {
  return (
    <BottomNavigationPrimitive.Item
      data-slot="bottom-navigation-item"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationItemClassName, className(state))
          : cn(bottomNavigationItemClassName, className)
      }
      {...props}
    />
  )
}

function BottomNavigationLink({ className, ...props }: BottomNavigationPrimitive.Link.Props) {
  return (
    <BottomNavigationPrimitive.Link
      data-slot="bottom-navigation-item-link"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationLinkClassName, className(state))
          : cn(bottomNavigationLinkClassName, className)
      }
      {...props}
    />
  )
}

function BottomNavigationIcon({ className, ...props }: BottomNavigationPrimitive.Icon.Props) {
  return (
    <BottomNavigationPrimitive.Icon
      data-slot="bottom-navigation-item-icon"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationIconClassName, className(state))
          : cn(bottomNavigationIconClassName, className)
      }
      {...props}
    />
  )
}

function BottomNavigationLabel({ className, ...props }: BottomNavigationPrimitive.Label.Props) {
  return (
    <BottomNavigationPrimitive.Label
      data-slot="bottom-navigation-item-label"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationLabelClassName, className(state))
          : cn(bottomNavigationLabelClassName, className)
      }
      {...props}
    />
  )
}

function BottomNavigationBadge({ className, ...props }: BottomNavigationPrimitive.Badge.Props) {
  return (
    <BottomNavigationPrimitive.Badge
      data-slot="bottom-navigation-item-badge"
      className={
        typeof className === 'function'
          ? (state) => cn(bottomNavigationBadgeClassName, className(state))
          : cn(bottomNavigationBadgeClassName, className)
      }
      {...props}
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
