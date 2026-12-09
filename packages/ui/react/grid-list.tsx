'use client'

import type * as React from 'react'
import { GridList as GridListPrimitive } from '@hamur/ui-react/grid-list'
import {
  gridListClassName,
  gridListEmptyClassName,
  gridListGroupClassName,
  gridListGroupLabelClassName,
  gridListItemClassName,
  gridListItemContentClassName,
  gridListItemDescriptionClassName,
  gridListItemHandleClassName,
  gridListItemIndicatorCheckClassName,
  gridListItemIndicatorClassName,
  gridListItemTextClassName,
} from '../styles/grid-list.ts'
import { cn } from '../styles/utils.ts'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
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
      {...props}
    >
      {children}
    </svg>
  )
}

// No shadcn item: one name per Base UI part (docs/design/log/grid-list.md, decision 40).
function GridList<Value, Multiple extends boolean | undefined = false>({
  className,
  ...props
}: GridListPrimitive.Root.Props<Value, Multiple>) {
  return (
    <GridListPrimitive.Root
      data-slot="grid-list"
      className={cn(gridListClassName, className)}
      {...props}
    />
  )
}

function GridListItem({ className, ...props }: GridListPrimitive.Item.Props) {
  return (
    <GridListPrimitive.Item
      data-slot="grid-list-item"
      className={cn(gridListItemClassName, className)}
      {...props}
    />
  )
}

function GridListItemContent({ className, ...props }: GridListPrimitive.ItemContent.Props) {
  return (
    <GridListPrimitive.ItemContent
      data-slot="grid-list-item-content"
      className={cn(gridListItemContentClassName, className)}
      {...props}
    />
  )
}

function GridListItemText({ className, ...props }: GridListPrimitive.ItemText.Props) {
  return (
    <GridListPrimitive.ItemText
      data-slot="grid-list-item-text"
      className={cn(gridListItemTextClassName, className)}
      {...props}
    />
  )
}

function GridListItemDescription({ className, ...props }: GridListPrimitive.ItemDescription.Props) {
  return (
    <GridListPrimitive.ItemDescription
      data-slot="grid-list-item-description"
      className={cn(gridListItemDescriptionClassName, className)}
      {...props}
    />
  )
}

function GridListItemIndicator({
  className,
  children,
  ...props
}: GridListPrimitive.ItemIndicator.Props) {
  return (
    <GridListPrimitive.ItemIndicator
      data-slot="grid-list-item-indicator"
      className={cn(gridListItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={gridListItemIndicatorCheckClassName}>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </GridListPrimitive.ItemIndicator>
  )
}

function GridListItemHandle({ className, children, ...props }: GridListPrimitive.ItemHandle.Props) {
  return (
    <GridListPrimitive.ItemHandle
      data-slot="grid-list-item-handle"
      className={cn(gridListItemHandleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <circle cx="9" cy="12" r="1" />
          <circle cx="9" cy="5" r="1" />
          <circle cx="9" cy="19" r="1" />
          <circle cx="15" cy="12" r="1" />
          <circle cx="15" cy="5" r="1" />
          <circle cx="15" cy="19" r="1" />
        </SvgIcon>
      )}
    </GridListPrimitive.ItemHandle>
  )
}

function GridListGroup({ className, ...props }: GridListPrimitive.Group.Props) {
  return (
    <GridListPrimitive.Group
      data-slot="grid-list-group"
      className={cn(gridListGroupClassName, className)}
      {...props}
    />
  )
}

function GridListGroupLabel({ className, ...props }: GridListPrimitive.GroupLabel.Props) {
  return (
    <GridListPrimitive.GroupLabel
      data-slot="grid-list-group-label"
      className={cn(gridListGroupLabelClassName, className)}
      {...props}
    />
  )
}

function GridListEmpty({ className, ...props }: GridListPrimitive.Empty.Props) {
  return (
    <GridListPrimitive.Empty
      data-slot="grid-list-empty"
      className={cn(gridListEmptyClassName, className)}
      {...props}
    />
  )
}

export {
  GridList,
  GridListEmpty,
  GridListGroup,
  GridListGroupLabel,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemHandle,
  GridListItemIndicator,
  GridListItemText,
}
