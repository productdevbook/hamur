import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Listbox as ListboxPrimitive } from '@hamur/ui-solid/listbox'
import type {
  ListboxEmptyProps,
  ListboxGroupLabelProps,
  ListboxGroupProps,
  ListboxItemIndicatorProps,
  ListboxItemProps,
  ListboxItemTextProps,
  ListboxRootProps,
  ListboxSeparatorProps,
} from '@hamur/ui-solid/listbox'
import {
  listboxClassName,
  listboxEmptyClassName,
  listboxGroupClassName,
  listboxGroupLabelClassName,
  listboxItemClassName,
  listboxItemIndicatorCheckClassName,
  listboxItemIndicatorClassName,
  listboxItemTextClassName,
  listboxSeparatorClassName,
} from '../styles/listbox.ts'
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

// No shadcn item: one name per Base UI part (docs/design/log/listbox.md).
function Listbox(props: ListboxRootProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.Root
      data-slot="listbox"
      class={cn(listboxClassName, props.class)}
      {...rest}
    />
  )
}

function ListboxItem(props: ListboxItemProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.Item
      data-slot="listbox-item"
      class={cn(listboxItemClassName, props.class)}
      {...rest}
    />
  )
}

function ListboxItemText(props: ListboxItemTextProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.ItemText
      data-slot="listbox-item-text"
      class={cn(listboxItemTextClassName, props.class)}
      {...rest}
    />
  )
}

function ListboxItemIndicator(props: ListboxItemIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <ListboxPrimitive.ItemIndicator
      data-slot="listbox-item-indicator"
      class={cn(listboxItemIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={listboxItemIndicatorCheckClassName}>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </ListboxPrimitive.ItemIndicator>
  )
}

function ListboxGroup(props: ListboxGroupProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.Group
      data-slot="listbox-group"
      class={cn(listboxGroupClassName, props.class)}
      {...rest}
    />
  )
}

function ListboxGroupLabel(props: ListboxGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.GroupLabel
      data-slot="listbox-group-label"
      class={cn(listboxGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ListboxSeparator(props: ListboxSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.Separator
      data-slot="listbox-separator"
      class={cn(listboxSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function ListboxEmpty(props: ListboxEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <ListboxPrimitive.Empty
      data-slot="listbox-empty"
      class={cn(listboxEmptyClassName, props.class)}
      {...rest}
    />
  )
}

export {
  Listbox,
  ListboxEmpty,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
}
