import { omit } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Menu as MenuPrimitive } from '@hamur/ui-solid/menu'
import type { MenuCheckboxItemProps, MenuRadioItemProps } from '@hamur/ui-solid/menu'
import { Menubar as MenubarPrimitive } from '@hamur/ui-solid/menubar'
import type { MenubarProps } from '@hamur/ui-solid/menubar'
import {
  menubarCheckboxItemClassName,
  menubarClassName,
  menubarContentClassName,
  menubarItemClassName,
  menubarItemIndicatorClassName,
  menubarLabelClassName,
  menubarRadioItemClassName,
  menubarSeparatorClassName,
  menubarShortcutClassName,
  menubarSubContentClassName,
  menubarSubTriggerClassName,
  menubarTriggerClassName,
} from '../styles/menubar.ts'
import { cn } from '../styles/utils.ts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu.tsx'

// lucide's `Check`, inline and hidden from assistive technology (10 · As built, BN-309).
function CheckIcon() {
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
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function Menubar(props: MenubarProps) {
  const rest = omit(props, 'class')
  return (
    <MenubarPrimitive data-slot="menubar" class={cn(menubarClassName, props.class)} {...rest} />
  )
}

function MenubarMenu(props: ComponentProps<typeof DropdownMenu>) {
  return <DropdownMenu data-slot="menubar-menu" {...props} />
}

function MenubarGroup(props: ComponentProps<typeof DropdownMenuGroup>) {
  return <DropdownMenuGroup data-slot="menubar-group" {...props} />
}

function MenubarPortal(props: ComponentProps<typeof DropdownMenuPortal>) {
  return <DropdownMenuPortal data-slot="menubar-portal" {...props} />
}

function MenubarTrigger(props: ComponentProps<typeof DropdownMenuTrigger>) {
  const rest = omit(props, 'class')
  return (
    <DropdownMenuTrigger
      data-slot="menubar-trigger"
      class={cn(menubarTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarContent(props: ComponentProps<typeof DropdownMenuContent>) {
  const rest = omit(props, 'class', 'positionerProps', 'align', 'alignOffset', 'sideOffset')
  return (
    <DropdownMenuContent
      positionerProps={props.positionerProps}
      data-slot="menubar-content"
      align={props.align ?? 'start'}
      alignOffset={props.alignOffset ?? -4}
      sideOffset={props.sideOffset ?? 8}
      class={cn(menubarContentClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarItem(props: ComponentProps<typeof DropdownMenuItem>) {
  const rest = omit(props, 'class', 'inset', 'variant')
  return (
    <DropdownMenuItem
      data-slot="menubar-item"
      data-inset={props.inset?.toString()}
      data-variant={props.variant ?? 'default'}
      class={cn(menubarItemClassName, props.class)}
      {...rest}
    />
  )
}

// The children of the checkbox and radio items go in beside their indicators, so they are
// elements, not functions of the item's state.
function MenubarCheckboxItem(
  props: Omit<MenuCheckboxItemProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'inset')
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="menubar-checkbox-item"
      data-inset={props.inset?.toString()}
      class={cn(menubarCheckboxItemClassName, props.class)}
      {...rest}
    >
      <span class={menubarItemIndicatorClassName}>
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {props.children}
    </MenuPrimitive.CheckboxItem>
  )
}

function MenubarRadioGroup(props: ComponentProps<typeof DropdownMenuRadioGroup>) {
  return <DropdownMenuRadioGroup data-slot="menubar-radio-group" {...props} />
}

function MenubarRadioItem(
  props: Omit<MenuRadioItemProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'inset', 'value')
  return (
    <MenuPrimitive.RadioItem
      data-slot="menubar-radio-item"
      value={props.value}
      data-inset={props.inset?.toString()}
      class={cn(menubarRadioItemClassName, props.class)}
      {...rest}
    >
      <span class={menubarItemIndicatorClassName}>
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {props.children}
    </MenuPrimitive.RadioItem>
  )
}

function MenubarLabel(
  props: ComponentProps<typeof DropdownMenuLabel> & {
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'inset')
  return (
    <DropdownMenuLabel
      data-slot="menubar-label"
      data-inset={props.inset?.toString()}
      class={cn(menubarLabelClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarSeparator(props: ComponentProps<typeof DropdownMenuSeparator>) {
  const rest = omit(props, 'class')
  return (
    <DropdownMenuSeparator
      data-slot="menubar-separator"
      class={cn(menubarSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarShortcut(props: ComponentProps<typeof DropdownMenuShortcut>) {
  const rest = omit(props, 'class')
  return (
    <DropdownMenuShortcut
      data-slot="menubar-shortcut"
      class={cn(menubarShortcutClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarSub(props: ComponentProps<typeof DropdownMenuSub>) {
  return <DropdownMenuSub data-slot="menubar-sub" {...props} />
}

function MenubarSubTrigger(
  props: ComponentProps<typeof DropdownMenuSubTrigger> & {
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'inset')
  return (
    <DropdownMenuSubTrigger
      data-slot="menubar-sub-trigger"
      data-inset={props.inset?.toString()}
      class={cn(menubarSubTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarSubContent(props: ComponentProps<typeof DropdownMenuSubContent>) {
  const rest = omit(props, 'class')
  return (
    <DropdownMenuSubContent
      data-slot="menubar-sub-content"
      class={cn(menubarSubContentClassName, props.class)}
      {...rest}
    />
  )
}

function MenubarLinkItem(props: ComponentProps<typeof MenuPrimitive.LinkItem>) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.LinkItem
      data-slot="menubar-link-item"
      class={cn(menubarItemClassName, props.class)}
      {...rest}
    />
  )
}

export {
  MenubarLinkItem,
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarPortal,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
}
