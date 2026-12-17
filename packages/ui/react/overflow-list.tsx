'use client'

import { OverflowList as OverflowListPrimitive } from '@hamur/ui-react/overflow-list'
import {
  overflowListClassName,
  overflowListIndicatorClassName,
  overflowListItemClassName,
} from '../styles/overflow-list.ts'
import { cn } from '../styles/utils.ts'

function OverflowList({ className, ...props }: OverflowListPrimitive.Root.Props) {
  return (
    <OverflowListPrimitive.Root
      data-slot="overflow-list"
      className={cn(overflowListClassName, className)}
      {...props}
    />
  )
}

function OverflowListItem({ className, ...props }: OverflowListPrimitive.Item.Props) {
  return (
    <OverflowListPrimitive.Item
      data-slot="overflow-list-item"
      className={cn(overflowListItemClassName, className)}
      {...props}
    />
  )
}

function OverflowListIndicator({ className, ...props }: OverflowListPrimitive.Indicator.Props) {
  return (
    <OverflowListPrimitive.Indicator
      data-slot="overflow-list-indicator"
      className={cn(overflowListIndicatorClassName, className)}
      {...props}
    />
  )
}

function OverflowListHiddenItems({ ...props }: OverflowListPrimitive.HiddenItems.Props) {
  return <OverflowListPrimitive.HiddenItems {...props} />
}

export { OverflowList, OverflowListHiddenItems, OverflowListIndicator, OverflowListItem }
