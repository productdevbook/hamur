'use client'

import type * as React from 'react'
import { Listbox as ListboxPrimitive } from '@hamur/ui-react/listbox'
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

// No shadcn item: one name per Base UI part (docs/design/log/listbox.md).
function Listbox<Value, Multiple extends boolean | undefined = false>({
  className,
  ...props
}: ListboxPrimitive.Root.Props<Value, Multiple>) {
  return (
    <ListboxPrimitive.Root
      data-slot="listbox"
      className={cn(listboxClassName, className)}
      {...props}
    />
  )
}

function ListboxItem({ className, ...props }: ListboxPrimitive.Item.Props) {
  return (
    <ListboxPrimitive.Item
      data-slot="listbox-item"
      className={cn(listboxItemClassName, className)}
      {...props}
    />
  )
}

function ListboxItemText({ className, ...props }: ListboxPrimitive.ItemText.Props) {
  return (
    <ListboxPrimitive.ItemText
      data-slot="listbox-item-text"
      className={cn(listboxItemTextClassName, className)}
      {...props}
    />
  )
}

function ListboxItemIndicator({
  className,
  children,
  ...props
}: ListboxPrimitive.ItemIndicator.Props) {
  return (
    <ListboxPrimitive.ItemIndicator
      data-slot="listbox-item-indicator"
      className={cn(listboxItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={listboxItemIndicatorCheckClassName}>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </ListboxPrimitive.ItemIndicator>
  )
}

function ListboxGroup({ className, ...props }: ListboxPrimitive.Group.Props) {
  return (
    <ListboxPrimitive.Group
      data-slot="listbox-group"
      className={cn(listboxGroupClassName, className)}
      {...props}
    />
  )
}

function ListboxGroupLabel({ className, ...props }: ListboxPrimitive.GroupLabel.Props) {
  return (
    <ListboxPrimitive.GroupLabel
      data-slot="listbox-group-label"
      className={cn(listboxGroupLabelClassName, className)}
      {...props}
    />
  )
}

function ListboxSeparator({ className, ...props }: ListboxPrimitive.Separator.Props) {
  return (
    <ListboxPrimitive.Separator
      data-slot="listbox-separator"
      className={cn(listboxSeparatorClassName, className)}
      {...props}
    />
  )
}

function ListboxEmpty({ className, ...props }: ListboxPrimitive.Empty.Props) {
  return (
    <ListboxPrimitive.Empty
      data-slot="listbox-empty"
      className={cn(listboxEmptyClassName, className)}
      {...props}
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
