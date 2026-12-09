'use client'

import type * as React from 'react'
import { Tree as TreePrimitive } from '@hamur/ui-react/tree'
import {
  treeClassName,
  treeEmptyClassName,
  treeGroupClassName,
  treeItemClassName,
  treeItemContentClassName,
  treeItemIndicatorCheckClassName,
  treeItemIndicatorClassName,
  treeItemIndicatorMixedClassName,
  treeItemTextClassName,
  treeItemToggleClassName,
} from '../styles/tree.ts'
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

// No shadcn item: one name per Base UI part (BN-331, question 10).
function Tree<Value, Multiple extends boolean | undefined = false>({
  className,
  ...props
}: TreePrimitive.Root.Props<Value, Multiple>) {
  return <TreePrimitive.Root data-slot="tree" className={cn(treeClassName, className)} {...props} />
}

function TreeItem({ className, ...props }: TreePrimitive.Item.Props) {
  return (
    <TreePrimitive.Item
      data-slot="tree-item"
      className={cn(treeItemClassName, className)}
      {...props}
    />
  )
}

function TreeItemContent({ className, ...props }: TreePrimitive.ItemContent.Props) {
  return (
    <TreePrimitive.ItemContent
      data-slot="tree-item-content"
      className={cn(treeItemContentClassName, className)}
      {...props}
    />
  )
}

function TreeItemToggle({ className, children, ...props }: TreePrimitive.ItemToggle.Props) {
  return (
    <TreePrimitive.ItemToggle
      data-slot="tree-item-toggle"
      className={cn(treeItemToggleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </TreePrimitive.ItemToggle>
  )
}

function TreeItemIndicator({ className, children, ...props }: TreePrimitive.ItemIndicator.Props) {
  return (
    <TreePrimitive.ItemIndicator
      data-slot="tree-item-indicator"
      className={cn(treeItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={treeItemIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon className={treeItemIndicatorMixedClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </TreePrimitive.ItemIndicator>
  )
}

function TreeItemText({ className, ...props }: TreePrimitive.ItemText.Props) {
  return (
    <TreePrimitive.ItemText
      data-slot="tree-item-text"
      className={cn(treeItemTextClassName, className)}
      {...props}
    />
  )
}

function TreeGroup({ className, ...props }: TreePrimitive.Group.Props) {
  return (
    <TreePrimitive.Group
      data-slot="tree-group"
      className={cn(treeGroupClassName, className)}
      {...props}
    />
  )
}

function TreeEmpty({ className, ...props }: TreePrimitive.Empty.Props) {
  return (
    <TreePrimitive.Empty
      data-slot="tree-empty"
      className={cn(treeEmptyClassName, className)}
      {...props}
    />
  )
}

export {
  Tree,
  TreeEmpty,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
}
