import { omit, Show } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-solid/autocomplete'
import type {
  AutocompleteEmptyProps,
  AutocompleteGroupProps,
  AutocompleteInputProps,
  AutocompleteItemProps,
  AutocompleteListProps,
  AutocompleteRootProps,
  AutocompleteSeparatorProps,
} from '@hamur/ui-solid/autocomplete'
import type { DialogRootProps } from '@hamur/ui-solid/dialog'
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
// render them with a function child of `CommandList` (a group's items with `<For>`).
// `autoHighlight="always"` keeps an item highlighted, as cmdk keeps one selected.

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

function SearchIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </SvgIcon>
  )
}

function CheckIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M20 6 9 17l-5-5" />
    </SvgIcon>
  )
}

function Command<ItemValue>(
  props: Omit<AutocompleteRootProps, 'items'> & {
    /** The items, or groups of items (`{ value, items }`), that the input filters. */
    items?: readonly ItemValue[]
    class?: string
  },
) {
  const rest = omit(props, 'class', 'children')
  return (
    <AutocompletePrimitive.Root inline open autoHighlight="always" {...rest}>
      <div data-slot="command" class={cn(commandClassName, props.class)}>
        {props.children}
      </div>
    </AutocompletePrimitive.Root>
  )
}

function CommandDialog(
  props: Omit<DialogRootProps, 'children'> & {
    title?: string
    description?: string
    class?: string
    showCloseButton?: boolean
    children: JSX.Element
  },
) {
  const rest = omit(props, 'title', 'description', 'children', 'class', 'showCloseButton')
  return (
    <Dialog {...rest}>
      <DialogHeader class={commandDialogHeaderClassName}>
        <DialogTitle>{props.title ?? 'Command Palette'}</DialogTitle>
        <DialogDescription>
          {props.description ?? 'Search for a command to run...'}
        </DialogDescription>
      </DialogHeader>
      <DialogContent
        class={cn(commandDialogContentClassName, props.class)}
        showCloseButton={props.showCloseButton ?? false}
      >
        {props.children}
      </DialogContent>
    </Dialog>
  )
}

function CommandInput(props: AutocompleteInputProps) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="command-input-wrapper" class={commandInputWrapperClassName}>
      <InputGroup class={commandInputGroupClassName}>
        <AutocompletePrimitive.Input
          data-slot="command-input"
          class={cn(commandInputClassName, props.class)}
          {...rest}
        />
        <InputGroupAddon>
          <SearchIcon class={commandInputIconClassName} />
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}

function CommandList(props: AutocompleteListProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.List
      data-slot="command-list"
      class={cn(commandListClassName, props.class)}
      {...rest}
    />
  )
}

function CommandEmpty(props: AutocompleteEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Empty
      data-slot="command-empty"
      class={cn(commandEmptyClassName, props.class)}
      {...rest}
    />
  )
}

// The heading goes in beside the group's children, so they are elements, not a function of the
// group's state.
function CommandGroup(
  props: Omit<AutocompleteGroupProps, 'children'> & {
    heading?: JSX.Element
    children?: JSX.Element
  },
) {
  const rest = omit(props, 'class', 'heading', 'children')
  return (
    <AutocompletePrimitive.Group
      data-slot="command-group"
      class={cn(commandGroupClassName, props.class)}
      {...rest}
    >
      <Show when={props.heading != null}>
        <AutocompletePrimitive.GroupLabel
          data-slot="command-group-heading"
          class={commandGroupHeadingClassName}
        >
          {props.heading}
        </AutocompletePrimitive.GroupLabel>
      </Show>
      {props.children}
    </AutocompletePrimitive.Group>
  )
}

function CommandSeparator(props: AutocompleteSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <AutocompletePrimitive.Separator
      data-slot="command-separator"
      class={cn(commandSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

// The check icon goes in after the item's children, so they are elements.
function CommandItem(
  props: Omit<AutocompleteItemProps, 'children'> & {
    children?: JSX.Element
  },
) {
  const rest = omit(props, 'class', 'children')
  return (
    <AutocompletePrimitive.Item
      data-slot="command-item"
      class={cn(commandItemClassName, props.class)}
      {...rest}
    >
      {props.children}
      <CheckIcon class={commandItemIconClassName} />
    </AutocompletePrimitive.Item>
  )
}

function CommandShortcut(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return (
    <span
      data-slot="command-shortcut"
      class={cn(commandShortcutClassName, props.class)}
      {...rest}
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
