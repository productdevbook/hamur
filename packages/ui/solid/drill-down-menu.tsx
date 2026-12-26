import { omit } from 'solid-js'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-solid/drill-down-menu'
import {
  type DrillDownMenuRootProps,
  type DrillDownMenuViewportProps,
  type DrillDownMenuLevelProps,
  type DrillDownMenuBackProps,
  type DrillDownMenuTitleProps,
  type DrillDownMenuListProps,
  type DrillDownMenuItemProps,
  type DrillDownMenuLinkProps,
  type DrillDownMenuTriggerProps,
} from '@hamur/ui-solid/drill-down-menu'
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

function DrillDownMenu(props: DrillDownMenuRootProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Root
      data-slot="drill-down-menu"
      class={cn(drillDownMenuClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuViewport(props: DrillDownMenuViewportProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Viewport
      data-slot="drill-down-menu-viewport"
      class={cn(drillDownMenuViewportClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuLevel(props: DrillDownMenuLevelProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Level
      data-slot="drill-down-menu-level"
      class={cn(drillDownMenuLevelClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuBack(props: DrillDownMenuBackProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <DrillDownMenuPrimitive.Back
      data-slot="drill-down-menu-level-back"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'sm' }),
        drillDownMenuBackClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function DrillDownMenuTitle(props: DrillDownMenuTitleProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Title
      data-slot="drill-down-menu-level-title"
      class={cn(drillDownMenuTitleClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuList(props: DrillDownMenuListProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.List
      data-slot="drill-down-menu-level-list"
      class={cn(drillDownMenuListClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuItem(props: DrillDownMenuItemProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Item
      data-slot="drill-down-menu-level-item"
      class={cn(drillDownMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuLink(props: DrillDownMenuLinkProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Link
      data-slot="drill-down-menu-level-link"
      class={cn(drillDownMenuLinkClassName, props.class)}
      {...rest}
    />
  )
}

function DrillDownMenuTrigger(props: DrillDownMenuTriggerProps) {
  const rest = omit(props, 'class')
  return (
    <DrillDownMenuPrimitive.Trigger
      data-slot="drill-down-menu-level-trigger"
      class={cn(drillDownMenuTriggerClassName, props.class)}
      {...rest}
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
