'use client'

import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-react/drill-down-menu'
import {
  drillDownMenuClassName,
  drillDownMenuViewportClassName,
  drillDownMenuLevelClassName,
  drillDownMenuBackClassName,
  drillDownMenuTitleClassName,
  drillDownMenuListClassName,
  drillDownMenuItemClassName,
  drillDownMenuLinkClassName,
  drillDownMenuTriggerClassName,
} from '../styles/drill-down-menu.ts'
import { cn } from '../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function DrillDownMenu({ className, ...props }: DrillDownMenuPrimitive.Root.Props) {
  return (
    <DrillDownMenuPrimitive.Root
      data-slot="drill-down-menu"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuClassName, className(state))
          : cn(drillDownMenuClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuViewport({ className, ...props }: DrillDownMenuPrimitive.Viewport.Props) {
  return (
    <DrillDownMenuPrimitive.Viewport
      data-slot="drill-down-menu-viewport"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuViewportClassName, className(state))
          : cn(drillDownMenuViewportClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuLevel({ className, ...props }: DrillDownMenuPrimitive.Level.Props) {
  return (
    <DrillDownMenuPrimitive.Level
      data-slot="drill-down-menu-level"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuLevelClassName, className(state))
          : cn(drillDownMenuLevelClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuBack({
  className,
  variant = 'ghost',
  size = 'sm',
  ...props
}: DrillDownMenuPrimitive.Back.Props & ButtonVariants) {
  return (
    <DrillDownMenuPrimitive.Back
      data-slot="drill-down-menu-level-back"
      className={
        typeof className === 'function'
          ? (state) =>
              cn(buttonVariants({ variant, size }), drillDownMenuBackClassName, className(state))
          : cn(buttonVariants({ variant, size }), drillDownMenuBackClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuTitle({ className, ...props }: DrillDownMenuPrimitive.Title.Props) {
  return (
    <DrillDownMenuPrimitive.Title
      data-slot="drill-down-menu-level-title"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuTitleClassName, className(state))
          : cn(drillDownMenuTitleClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuList({ className, ...props }: DrillDownMenuPrimitive.List.Props) {
  return (
    <DrillDownMenuPrimitive.List
      data-slot="drill-down-menu-level-list"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuListClassName, className(state))
          : cn(drillDownMenuListClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuItem({ className, ...props }: DrillDownMenuPrimitive.Item.Props) {
  return (
    <DrillDownMenuPrimitive.Item
      data-slot="drill-down-menu-level-item"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuItemClassName, className(state))
          : cn(drillDownMenuItemClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuLink({ className, ...props }: DrillDownMenuPrimitive.Link.Props) {
  return (
    <DrillDownMenuPrimitive.Link
      data-slot="drill-down-menu-level-link"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuLinkClassName, className(state))
          : cn(drillDownMenuLinkClassName, className)
      }
      {...props}
    />
  )
}

function DrillDownMenuTrigger({ className, ...props }: DrillDownMenuPrimitive.Trigger.Props) {
  return (
    <DrillDownMenuPrimitive.Trigger
      data-slot="drill-down-menu-level-trigger"
      className={
        typeof className === 'function'
          ? (state) => cn(drillDownMenuTriggerClassName, className(state))
          : cn(drillDownMenuTriggerClassName, className)
      }
      {...props}
    />
  )
}

export {
  DrillDownMenu,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
  DrillDownMenuBack,
  DrillDownMenuTitle,
  DrillDownMenuList,
  DrillDownMenuItem,
  DrillDownMenuLink,
  DrillDownMenuTrigger,
}
