import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-solid/tree-select'
import type {
  TreeSelectArrowProps,
  TreeSelectBackdropProps,
  TreeSelectClearProps,
  TreeSelectEmptyProps,
  TreeSelectGroupProps,
  TreeSelectIconProps,
  TreeSelectInputProps,
  TreeSelectItemContentProps,
  TreeSelectItemIndicatorProps,
  TreeSelectItemProps,
  TreeSelectItemTextProps,
  TreeSelectItemToggleProps,
  TreeSelectPopupProps,
  TreeSelectPortalProps,
  TreeSelectPositionerProps,
  TreeSelectStatusProps,
  TreeSelectTreeProps,
  TreeSelectTriggerProps,
  TreeSelectValueProps,
} from '@hamur/ui-solid/tree-select'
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
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `Portal` > `Positioner` > `Popup`, as the headless anatomy has it.
const TreeSelect = TreeSelectPrimitive.Root

/** `select`'s trigger: its content, then the chevron as the Base UI icon. */
function TreeSelectTrigger(props: TreeSelectTriggerProps & { size?: 'sm' | 'default' }) {
  const rest = omit(props, 'class', 'size', 'children')
  return (
    <TreeSelectPrimitive.Trigger
      data-slot="tree-select-trigger"
      data-size={props.size ?? 'default'}
      class={cn(treeSelectTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <TreeSelectIcon />
    </TreeSelectPrimitive.Trigger>
  )
}

function TreeSelectValue(props: TreeSelectValueProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Value
      data-slot="tree-select-value"
      class={cn(treeSelectValueClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectIcon(props: TreeSelectIconProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreeSelectPrimitive.Icon
      data-slot="tree-select-icon"
      class={cn(treeSelectIconClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </TreeSelectPrimitive.Icon>
  )
}

/** A ghost icon button with lucide's X, named "Clear" as Base UI names it without content. */
function TreeSelectClear(props: TreeSelectClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <TreeSelectPrimitive.Clear
      data-slot="tree-select-clear"
      aria-label={props.children == null ? 'Clear' : undefined}
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        treeSelectClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TreeSelectPrimitive.Clear>
  )
}

function TreeSelectPortal(props: TreeSelectPortalProps) {
  return <TreeSelectPrimitive.Portal data-slot="tree-select-portal" {...props} />
}

function TreeSelectBackdrop(props: TreeSelectBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Backdrop
      data-slot="tree-select-backdrop"
      class={cn(treeSelectBackdropClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectPositioner(props: TreeSelectPositionerProps) {
  const rest = omit(props, 'class', 'sideOffset')
  return (
    <TreeSelectPrimitive.Positioner
      data-slot="tree-select-positioner"
      sideOffset={props.sideOffset ?? 4}
      class={cn(treeSelectPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectPopup(props: TreeSelectPopupProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Popup
      data-slot="tree-select-popup"
      class={cn(treeSelectPopupClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectArrow(props: TreeSelectArrowProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Arrow
      data-slot="tree-select-arrow"
      class={cn(treeSelectArrowClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectInput(props: TreeSelectInputProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Input
      data-slot="tree-select-input"
      class={cn(treeSelectInputClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectTree(props: TreeSelectTreeProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Tree
      data-slot="tree-select-tree"
      class={cn(treeSelectTreeClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectItem(props: TreeSelectItemProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Item
      data-slot="tree-select-item"
      class={cn(treeSelectItemClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectItemContent(props: TreeSelectItemContentProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.ItemContent
      data-slot="tree-select-item-content"
      class={cn(treeSelectItemContentClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectItemToggle(props: TreeSelectItemToggleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreeSelectPrimitive.ItemToggle
      data-slot="tree-select-item-toggle"
      class={cn(treeSelectItemToggleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </TreeSelectPrimitive.ItemToggle>
  )
}

function TreeSelectItemIndicator(props: TreeSelectItemIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreeSelectPrimitive.ItemIndicator
      data-slot="tree-select-item-indicator"
      class={cn(treeSelectItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={treeSelectItemIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon class={treeSelectItemIndicatorMixedClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </TreeSelectPrimitive.ItemIndicator>
  )
}

function TreeSelectItemText(props: TreeSelectItemTextProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.ItemText
      data-slot="tree-select-item-text"
      class={cn(treeSelectItemTextClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectGroup(props: TreeSelectGroupProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Group
      data-slot="tree-select-group"
      class={cn(treeSelectGroupClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectEmpty(props: TreeSelectEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Empty
      data-slot="tree-select-empty"
      class={cn(treeSelectEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function TreeSelectStatus(props: TreeSelectStatusProps) {
  const rest = omit(props, 'class')
  return (
    <TreeSelectPrimitive.Status
      data-slot="tree-select-status"
      class={cn(treeSelectStatusClassName, props.class)}
      {...rest}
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
