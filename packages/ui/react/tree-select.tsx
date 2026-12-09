'use client'

import type * as React from 'react'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-react/tree-select'
import type { VariantProps } from 'class-variance-authority'
import {
  treeSelectArrowClassName,
  treeSelectBackdropClassName,
  treeSelectClearClassName,
  treeSelectEmptyClassName,
  treeSelectGroupClassName,
  treeSelectIconClassName,
  treeSelectInputClassName,
  treeSelectItemClassName,
  treeSelectItemContentClassName,
  treeSelectItemIndicatorCheckClassName,
  treeSelectItemIndicatorClassName,
  treeSelectItemIndicatorMixedClassName,
  treeSelectItemTextClassName,
  treeSelectItemToggleClassName,
  treeSelectPopupClassName,
  treeSelectPositionerClassName,
  treeSelectStatusClassName,
  treeSelectTreeClassName,
  treeSelectTriggerClassName,
  treeSelectValueClassName,
} from '../styles/tree-select.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `Portal` > `Positioner` > `Popup`, as the headless anatomy has it.
const TreeSelect = TreeSelectPrimitive.Root

/** `select`'s trigger: its content, then the chevron as the Base UI icon. */
function TreeSelectTrigger({
  className,
  size = 'default',
  children,
  ...props
}: TreeSelectPrimitive.Trigger.Props & { size?: 'sm' | 'default' }) {
  return (
    <TreeSelectPrimitive.Trigger
      data-slot="tree-select-trigger"
      data-size={size}
      className={cn(treeSelectTriggerClassName, className)}
      {...props}
    >
      {children}
      <TreeSelectIcon />
    </TreeSelectPrimitive.Trigger>
  )
}

function TreeSelectValue({ className, ...props }: TreeSelectPrimitive.Value.Props) {
  return (
    <TreeSelectPrimitive.Value
      data-slot="tree-select-value"
      className={cn(treeSelectValueClassName, className)}
      {...props}
    />
  )
}

function TreeSelectIcon({ className, children, ...props }: TreeSelectPrimitive.Icon.Props) {
  return (
    <TreeSelectPrimitive.Icon
      data-slot="tree-select-icon"
      className={cn(treeSelectIconClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </TreeSelectPrimitive.Icon>
  )
}

/** A ghost icon button with lucide's X, named "Clear" as Base UI names it without content. */
function TreeSelectClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: TreeSelectPrimitive.Clear.Props & ButtonVariants) {
  return (
    <TreeSelectPrimitive.Clear
      data-slot="tree-select-clear"
      aria-label={children == null ? 'Clear' : undefined}
      className={cn(buttonVariants({ variant, size }), treeSelectClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TreeSelectPrimitive.Clear>
  )
}

function TreeSelectPortal({ ...props }: TreeSelectPrimitive.Portal.Props) {
  return <TreeSelectPrimitive.Portal data-slot="tree-select-portal" {...props} />
}

function TreeSelectBackdrop({ className, ...props }: TreeSelectPrimitive.Backdrop.Props) {
  return (
    <TreeSelectPrimitive.Backdrop
      data-slot="tree-select-backdrop"
      className={cn(treeSelectBackdropClassName, className)}
      {...props}
    />
  )
}

function TreeSelectPositioner({
  className,
  sideOffset = 4,
  ...props
}: TreeSelectPrimitive.Positioner.Props) {
  return (
    <TreeSelectPrimitive.Positioner
      data-slot="tree-select-positioner"
      sideOffset={sideOffset}
      className={cn(treeSelectPositionerClassName, className)}
      {...props}
    />
  )
}

function TreeSelectPopup({ className, ...props }: TreeSelectPrimitive.Popup.Props) {
  return (
    <TreeSelectPrimitive.Popup
      data-slot="tree-select-popup"
      className={cn(treeSelectPopupClassName, className)}
      {...props}
    />
  )
}

function TreeSelectArrow({ className, ...props }: TreeSelectPrimitive.Arrow.Props) {
  return (
    <TreeSelectPrimitive.Arrow
      data-slot="tree-select-arrow"
      className={cn(treeSelectArrowClassName, className)}
      {...props}
    />
  )
}

function TreeSelectInput({ className, ...props }: TreeSelectPrimitive.Input.Props) {
  return (
    <TreeSelectPrimitive.Input
      data-slot="tree-select-input"
      className={cn(treeSelectInputClassName, className)}
      {...props}
    />
  )
}

function TreeSelectTree({ className, ...props }: TreeSelectPrimitive.Tree.Props) {
  return (
    <TreeSelectPrimitive.Tree
      data-slot="tree-select-tree"
      className={cn(treeSelectTreeClassName, className)}
      {...props}
    />
  )
}

function TreeSelectItem({ className, ...props }: TreeSelectPrimitive.Item.Props) {
  return (
    <TreeSelectPrimitive.Item
      data-slot="tree-select-item"
      className={cn(treeSelectItemClassName, className)}
      {...props}
    />
  )
}

function TreeSelectItemContent({ className, ...props }: TreeSelectPrimitive.ItemContent.Props) {
  return (
    <TreeSelectPrimitive.ItemContent
      data-slot="tree-select-item-content"
      className={cn(treeSelectItemContentClassName, className)}
      {...props}
    />
  )
}

function TreeSelectItemToggle({
  className,
  children,
  ...props
}: TreeSelectPrimitive.ItemToggle.Props) {
  return (
    <TreeSelectPrimitive.ItemToggle
      data-slot="tree-select-item-toggle"
      className={cn(treeSelectItemToggleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </TreeSelectPrimitive.ItemToggle>
  )
}

function TreeSelectItemIndicator({
  className,
  children,
  ...props
}: TreeSelectPrimitive.ItemIndicator.Props) {
  return (
    <TreeSelectPrimitive.ItemIndicator
      data-slot="tree-select-item-indicator"
      className={cn(treeSelectItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={treeSelectItemIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon className={treeSelectItemIndicatorMixedClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </TreeSelectPrimitive.ItemIndicator>
  )
}

function TreeSelectItemText({ className, ...props }: TreeSelectPrimitive.ItemText.Props) {
  return (
    <TreeSelectPrimitive.ItemText
      data-slot="tree-select-item-text"
      className={cn(treeSelectItemTextClassName, className)}
      {...props}
    />
  )
}

function TreeSelectGroup({ className, ...props }: TreeSelectPrimitive.Group.Props) {
  return (
    <TreeSelectPrimitive.Group
      data-slot="tree-select-group"
      className={cn(treeSelectGroupClassName, className)}
      {...props}
    />
  )
}

function TreeSelectEmpty({ className, ...props }: TreeSelectPrimitive.Empty.Props) {
  return (
    <TreeSelectPrimitive.Empty
      data-slot="tree-select-empty"
      className={cn(treeSelectEmptyClassName, className)}
      {...props}
    />
  )
}

function TreeSelectStatus({ className, ...props }: TreeSelectPrimitive.Status.Props) {
  return (
    <TreeSelectPrimitive.Status
      data-slot="tree-select-status"
      className={cn(treeSelectStatusClassName, className)}
      {...props}
    />
  )
}

export {
  TreeSelect,
  TreeSelectArrow,
  TreeSelectBackdrop,
  TreeSelectClear,
  TreeSelectEmpty,
  TreeSelectGroup,
  TreeSelectIcon,
  TreeSelectInput,
  TreeSelectItem,
  TreeSelectItemContent,
  TreeSelectItemIndicator,
  TreeSelectItemText,
  TreeSelectItemToggle,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectStatus,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
}
