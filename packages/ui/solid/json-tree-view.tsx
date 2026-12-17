import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-solid/json-tree-view'
import type {
  JsonTreeViewCountProps,
  JsonTreeViewGroupProps,
  JsonTreeViewItemContentProps,
  JsonTreeViewItemProps,
  JsonTreeViewItemToggleProps,
  JsonTreeViewKeyProps,
  JsonTreeViewRootProps,
  JsonTreeViewValueProps,
} from '@hamur/ui-solid/json-tree-view'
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

function JsonTreeView(props: JsonTreeViewRootProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.Root
      data-slot="json-tree-view"
      class={cn(jsonTreeViewClassName, props.class)}
      {...rest}
    />
  )
}

function JsonTreeViewItem(props: JsonTreeViewItemProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.Item
      data-slot="json-tree-view-item"
      class={cn(jsonTreeViewItemClassName, props.class)}
      {...rest}
    />
  )
}

function JsonTreeViewItemContent(props: JsonTreeViewItemContentProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.ItemContent
      data-slot="json-tree-view-item-content"
      class={cn(jsonTreeViewItemContentClassName, props.class)}
      {...rest}
    />
  )
}

function JsonTreeViewItemToggle(props: JsonTreeViewItemToggleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <JsonTreeViewPrimitive.ItemToggle
      data-slot="json-tree-view-item-toggle"
      class={cn(jsonTreeViewItemToggleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </JsonTreeViewPrimitive.ItemToggle>
  )
}

function JsonTreeViewKey(props: JsonTreeViewKeyProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.Key
      data-slot="json-tree-view-key"
      class={cn(jsonTreeViewKeyClassName, props.class)}
      {...rest}
    />
  )
}

function JsonTreeViewValue(props: JsonTreeViewValueProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.Value
      data-slot="json-tree-view-value"
      class={cn(jsonTreeViewValueClassName, props.class)}
      {...rest}
    />
  )
}

function JsonTreeViewCount(props: JsonTreeViewCountProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.Count
      data-slot="json-tree-view-count"
      class={cn(jsonTreeViewCountClassName, props.class)}
      {...rest}
    />
  )
}

function JsonTreeViewGroup(props: JsonTreeViewGroupProps) {
  const rest = omit(props, 'class')
  return (
    <JsonTreeViewPrimitive.Group
      data-slot="json-tree-view-group"
      class={cn(jsonTreeViewGroupClassName, props.class)}
      {...rest}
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
