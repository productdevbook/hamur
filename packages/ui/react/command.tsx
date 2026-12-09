'use client'

import * as React from 'react'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-react/autocomplete'
import {
  commandClassName,
  commandDialogContentClassName,
  commandDialogHeaderClassName,
  commandEmptyClassName,
  commandGroupClassName,
  commandGroupHeadingClassName,
  commandInputClassName,
  commandInputGroupClassName,
  commandInputIconClassName,
  commandInputWrapperClassName,
  commandItemClassName,
  commandItemIconClassName,
  commandListClassName,
  commandSeparatorClassName,
  commandShortcutClassName,
} from '../styles/command.ts'
import { cn } from '../styles/utils.ts'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog.tsx'
import { InputGroup, InputGroupAddon } from './input-group.tsx'

// shadcn's names over Base UI's Autocomplete with its list inline (`inline` and `open`), in place
// of cmdk. Filtering and the keyboard are the Autocomplete's: pass the items to `Command` and
// render them with a function child of `CommandList` (a group's items with `group.items.map`).
// `autoHighlight="always"` keeps an item highlighted, as cmdk keeps one selected.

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

function SearchIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </SvgIcon>
  )
}

function CheckIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M20 6 9 17l-5-5" />
    </SvgIcon>
  )
}

function Command<ItemValue>({
  className,
  children,
  ...props
}: Omit<AutocompletePrimitive.Root.Props<ItemValue>, 'items'> & {
  /** The items, or groups of items (`{ value, items }`), that the input filters. */
  items?: readonly ItemValue[]
  className?: string
}) {
  return (
    <AutocompletePrimitive.Root inline open autoHighlight="always" {...props}>
      <div data-slot="command" className={cn(commandClassName, className)}>
        {children}
      </div>
    </AutocompletePrimitive.Root>
  )
}

function CommandDialog({
  title = 'Command Palette',
  description = 'Search for a command to run...',
  children,
  className,
  showCloseButton = false,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, 'children'> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
  children: React.ReactNode
}) {
  return (
    <Dialog {...props}>
      <DialogHeader className={commandDialogHeaderClassName}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogContent
        className={cn(commandDialogContentClassName, className)}
        showCloseButton={showCloseButton}
      >
        {children}
      </DialogContent>
    </Dialog>
  )
}

function CommandInput({ className, ...props }: AutocompletePrimitive.Input.Props) {
  return (
    <div data-slot="command-input-wrapper" className={commandInputWrapperClassName}>
      <InputGroup className={commandInputGroupClassName}>
        <AutocompletePrimitive.Input
          data-slot="command-input"
          className={cn(commandInputClassName, className)}
          {...props}
        />
        <InputGroupAddon>
          <SearchIcon className={commandInputIconClassName} />
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}

function CommandList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      data-slot="command-list"
      className={cn(commandListClassName, className)}
      {...props}
    />
  )
}

function CommandEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      data-slot="command-empty"
      className={cn(commandEmptyClassName, className)}
      {...props}
    />
  )
}

function CommandGroup({
  className,
  heading,
  children,
  ...props
}: AutocompletePrimitive.Group.Props & {
  heading?: React.ReactNode
}) {
  return (
    <AutocompletePrimitive.Group
      data-slot="command-group"
      className={cn(commandGroupClassName, className)}
      {...props}
    >
      {heading != null && (
        <AutocompletePrimitive.GroupLabel
          data-slot="command-group-heading"
          className={commandGroupHeadingClassName}
        >
          {heading}
        </AutocompletePrimitive.GroupLabel>
      )}
      {children}
    </AutocompletePrimitive.Group>
  )
}

function CommandSeparator({ className, ...props }: AutocompletePrimitive.Separator.Props) {
  return (
    <AutocompletePrimitive.Separator
      data-slot="command-separator"
      className={cn(commandSeparatorClassName, className)}
      {...props}
    />
  )
}

function CommandItem({ className, children, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      data-slot="command-item"
      className={cn(commandItemClassName, className)}
      {...props}
    >
      {children}
      <CheckIcon className={commandItemIconClassName} />
    </AutocompletePrimitive.Item>
  )
}

function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(commandShortcutClassName, className)}
      {...props}
    />
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
