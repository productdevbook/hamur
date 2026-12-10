import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { GridList as GridListPrimitive } from '@hamur/ui-solid/grid-list'
import type {
  GridListEmptyProps,
  GridListGroupLabelProps,
  GridListGroupProps,
  GridListItemContentProps,
  GridListItemDescriptionProps,
  GridListItemHandleProps,
  GridListItemIndicatorProps,
  GridListItemProps,
  GridListItemTextProps,
  GridListRootProps,
} from '@hamur/ui-solid/grid-list'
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

// No shadcn item: one name per Base UI part (docs/design/log/grid-list.md, decision 40).
function GridList(props: GridListRootProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.Root
      data-slot="grid-list"
      class={cn(gridListClassName, props.class)}
      {...rest}
    />
  )
}

function GridListItem(props: GridListItemProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.Item
      data-slot="grid-list-item"
      class={cn(gridListItemClassName, props.class)}
      {...rest}
    />
  )
}

function GridListItemContent(props: GridListItemContentProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.ItemContent
      data-slot="grid-list-item-content"
      class={cn(gridListItemContentClassName, props.class)}
      {...rest}
    />
  )
}

function GridListItemText(props: GridListItemTextProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.ItemText
      data-slot="grid-list-item-text"
      class={cn(gridListItemTextClassName, props.class)}
      {...rest}
    />
  )
}

function GridListItemDescription(props: GridListItemDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.ItemDescription
      data-slot="grid-list-item-description"
      class={cn(gridListItemDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function GridListItemIndicator(props: GridListItemIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <GridListPrimitive.ItemIndicator
      data-slot="grid-list-item-indicator"
      class={cn(gridListItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={gridListItemIndicatorCheckClassName}>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </GridListPrimitive.ItemIndicator>
  )
}

function GridListItemHandle(props: GridListItemHandleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <GridListPrimitive.ItemHandle
      data-slot="grid-list-item-handle"
      class={cn(gridListItemHandleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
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

function GridListGroup(props: GridListGroupProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.Group
      data-slot="grid-list-group"
      class={cn(gridListGroupClassName, props.class)}
      {...rest}
    />
  )
}

function GridListGroupLabel(props: GridListGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.GroupLabel
      data-slot="grid-list-group-label"
      class={cn(gridListGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function GridListEmpty(props: GridListEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <GridListPrimitive.Empty
      data-slot="grid-list-empty"
      class={cn(gridListEmptyClassName, props.class)}
      {...rest}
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
