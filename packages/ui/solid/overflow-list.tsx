import { omit } from 'solid-js'
import { OverflowList as OverflowListPrimitive } from '@hamur/ui-solid/overflow-list'
import type {
  OverflowListHiddenItemsProps,
  OverflowListIndicatorProps,
  OverflowListItemProps,
  OverflowListRootProps,
} from '@hamur/ui-solid/overflow-list'
import {
  overflowListClassName,
  overflowListIndicatorClassName,
  overflowListItemClassName,
} from '../styles/overflow-list.ts'
import { cn } from '../styles/utils.ts'

function OverflowList(props: OverflowListRootProps) {
  const rest = omit(props, 'class')
  return (
    <OverflowListPrimitive.Root
      data-slot="overflow-list"
      class={cn(overflowListClassName, props.class)}
      {...rest}
    />
  )
}

function OverflowListItem(props: OverflowListItemProps) {
  const rest = omit(props, 'class')
  return (
    <OverflowListPrimitive.Item
      data-slot="overflow-list-item"
      class={cn(overflowListItemClassName, props.class)}
      {...rest}
    />
  )
}

function OverflowListIndicator(props: OverflowListIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <OverflowListPrimitive.Indicator
      data-slot="overflow-list-indicator"
      class={cn(overflowListIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function OverflowListHiddenItems(props: OverflowListHiddenItemsProps) {
  return <OverflowListPrimitive.HiddenItems {...props} />
}

export { OverflowList, OverflowListHiddenItems, OverflowListIndicator, OverflowListItem }
