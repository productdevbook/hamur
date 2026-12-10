import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Tree as TreePrimitive } from '@hamur/ui-solid/tree'
import type {
  TreeEmptyProps,
  TreeGroupProps,
  TreeItemContentProps,
  TreeItemIndicatorProps,
  TreeItemProps,
  TreeItemTextProps,
  TreeItemToggleProps,
  TreeRootProps,
} from '@hamur/ui-solid/tree'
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

// No shadcn item: one name per Base UI part (BN-331, question 10).
function Tree(props: TreeRootProps) {
  const rest = omit(props, 'class')
  return <TreePrimitive.Root data-slot="tree" class={cn(treeClassName, props.class)} {...rest} />
}

function TreeItem(props: TreeItemProps) {
  const rest = omit(props, 'class')
  return (
    <TreePrimitive.Item
      data-slot="tree-item"
      class={cn(treeItemClassName, props.class)}
      {...rest}
    />
  )
}

function TreeItemContent(props: TreeItemContentProps) {
  const rest = omit(props, 'class')
  return (
    <TreePrimitive.ItemContent
      data-slot="tree-item-content"
      class={cn(treeItemContentClassName, props.class)}
      {...rest}
    />
  )
}

function TreeItemToggle(props: TreeItemToggleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreePrimitive.ItemToggle
      data-slot="tree-item-toggle"
      class={cn(treeItemToggleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </TreePrimitive.ItemToggle>
  )
}

function TreeItemIndicator(props: TreeItemIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TreePrimitive.ItemIndicator
      data-slot="tree-item-indicator"
      class={cn(treeItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={treeItemIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon class={treeItemIndicatorMixedClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </TreePrimitive.ItemIndicator>
  )
}

function TreeItemText(props: TreeItemTextProps) {
  const rest = omit(props, 'class')
  return (
    <TreePrimitive.ItemText
      data-slot="tree-item-text"
      class={cn(treeItemTextClassName, props.class)}
      {...rest}
    />
  )
}

function TreeGroup(props: TreeGroupProps) {
  const rest = omit(props, 'class')
  return (
    <TreePrimitive.Group
      data-slot="tree-group"
      class={cn(treeGroupClassName, props.class)}
      {...rest}
    />
  )
}

function TreeEmpty(props: TreeEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <TreePrimitive.Empty
      data-slot="tree-empty"
      class={cn(treeEmptyClassName, props.class)}
      {...rest}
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
