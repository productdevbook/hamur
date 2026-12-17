'use client'

import type * as React from 'react'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-react/json-tree-view'
import {
  jsonTreeViewClassName,
  jsonTreeViewCountClassName,
  jsonTreeViewGroupClassName,
  jsonTreeViewItemClassName,
  jsonTreeViewItemContentClassName,
  jsonTreeViewItemToggleClassName,
  jsonTreeViewKeyClassName,
  jsonTreeViewValueClassName,
} from '../styles/json-tree-view.ts'
import { cn } from '../styles/utils.ts'

// lucide's icons, inline and hidden from assistive technology.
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

function JsonTreeView({ className, ...props }: JsonTreeViewPrimitive.Root.Props) {
  return (
    <JsonTreeViewPrimitive.Root
      data-slot="json-tree-view"
      className={cn(jsonTreeViewClassName, className)}
      {...props}
    />
  )
}

function JsonTreeViewItem({ className, ...props }: JsonTreeViewPrimitive.Item.Props) {
  return (
    <JsonTreeViewPrimitive.Item
      data-slot="json-tree-view-item"
      className={cn(jsonTreeViewItemClassName, className)}
      {...props}
    />
  )
}

function JsonTreeViewItemContent({ className, ...props }: JsonTreeViewPrimitive.ItemContent.Props) {
  return (
    <JsonTreeViewPrimitive.ItemContent
      data-slot="json-tree-view-item-content"
      className={cn(jsonTreeViewItemContentClassName, className)}
      {...props}
    />
  )
}

function JsonTreeViewItemToggle({
  className,
  children,
  ...props
}: JsonTreeViewPrimitive.ItemToggle.Props) {
  return (
    <JsonTreeViewPrimitive.ItemToggle
      data-slot="json-tree-view-item-toggle"
      className={cn(jsonTreeViewItemToggleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </JsonTreeViewPrimitive.ItemToggle>
  )
}

function JsonTreeViewKey({ className, ...props }: JsonTreeViewPrimitive.Key.Props) {
  return (
    <JsonTreeViewPrimitive.Key
      data-slot="json-tree-view-key"
      className={cn(jsonTreeViewKeyClassName, className)}
      {...props}
    />
  )
}

function JsonTreeViewValue({ className, ...props }: JsonTreeViewPrimitive.Value.Props) {
  return (
    <JsonTreeViewPrimitive.Value
      data-slot="json-tree-view-value"
      className={cn(jsonTreeViewValueClassName, className)}
      {...props}
    />
  )
}

function JsonTreeViewCount({ className, ...props }: JsonTreeViewPrimitive.Count.Props) {
  return (
    <JsonTreeViewPrimitive.Count
      data-slot="json-tree-view-count"
      className={cn(jsonTreeViewCountClassName, className)}
      {...props}
    />
  )
}

function JsonTreeViewGroup({ className, ...props }: JsonTreeViewPrimitive.Group.Props) {
  return (
    <JsonTreeViewPrimitive.Group
      data-slot="json-tree-view-group"
      className={cn(jsonTreeViewGroupClassName, className)}
      {...props}
    />
  )
}

export {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
}
