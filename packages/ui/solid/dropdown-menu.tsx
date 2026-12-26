import { omit } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Menu as MenuPrimitive } from '@hamur/ui-solid/menu'
import type {
  MenuCheckboxItemProps,
  MenuGroupLabelProps,
  MenuGroupProps,
  MenuItemProps,
  MenuPopupProps,
  MenuPortalProps,
  MenuPositionerProps,
  MenuRadioGroupProps,
  MenuRadioItemProps,
  MenuRootProps,
  MenuSubmenuRootProps,
  MenuSubmenuTriggerProps,
  MenuTriggerProps,
} from '@hamur/ui-solid/menu'
import type { SeparatorProps } from '@hamur/ui-solid/separator'
import {
  dropdownMenuCheckboxItemClassName,
  dropdownMenuContentClassName,
  dropdownMenuContentPositionerClassName,
  dropdownMenuItemClassName,
  dropdownMenuItemIndicatorClassName,
  dropdownMenuLabelClassName,
  dropdownMenuRadioItemClassName,
  dropdownMenuSeparatorClassName,
  dropdownMenuShortcutClassName,
  dropdownMenuSubContentClassName,
  dropdownMenuSubTriggerClassName,
  dropdownMenuSubTriggerIconClassName,
  dropdownMenuInputClassName,
  dropdownMenuListClassName,
  dropdownMenuClearClassName,
  dropdownMenuEmptyClassName,
} from '../styles/dropdown-menu.ts'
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

function ChevronRightIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m9 18 6-6-6-6" />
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

function DropdownMenu(props: MenuRootProps) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

function DropdownMenuPortal(props: MenuPortalProps) {
  return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuTrigger(props: MenuTriggerProps) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

function DropdownMenuContent(
  props: MenuPopupProps &
    Pick<MenuPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<
        MenuPositionerProps,
        | 'anchor'
        | 'positionMethod'
        | 'collisionBoundary'
        | 'collisionPadding'
        | 'sticky'
        | 'arrowPadding'
        | 'disableAnchorTracking'
        | 'collisionAvoidance'
      >
    },
) {
  const rest = omit(props, 'positionerProps', 'class', 'align', 'alignOffset', 'side', 'sideOffset')
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        class={dropdownMenuContentPositionerClassName}
        align={props.align ?? 'start'}
        alignOffset={props.alignOffset ?? 0}
        side={props.side ?? 'bottom'}
        sideOffset={props.sideOffset ?? 4}
        {...props.positionerProps}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          class={cn(dropdownMenuContentClassName, props.class)}
          {...rest}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

function DropdownMenuGroup(props: MenuGroupProps) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuLabel(
  props: MenuGroupLabelProps & {
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'inset')
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      data-inset={props.inset?.toString()}
      class={cn(dropdownMenuLabelClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuItem(
  props: MenuItemProps & {
    inset?: boolean
    variant?: 'default' | 'destructive'
  },
) {
  const rest = omit(props, 'class', 'inset', 'variant')
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={props.inset?.toString()}
      data-variant={props.variant ?? 'default'}
      class={cn(dropdownMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuSub(props: MenuSubmenuRootProps) {
  return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />
}

// The children of the sub-trigger and of the checkbox and radio items go in beside their icons, so
// they are elements, not functions of the part's state.
function DropdownMenuSubTrigger(
  props: Omit<MenuSubmenuTriggerProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'inset', 'children')
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={props.inset?.toString()}
      class={cn(dropdownMenuSubTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <ChevronRightIcon class={dropdownMenuSubTriggerIconClassName} />
    </MenuPrimitive.SubmenuTrigger>
  )
}

function DropdownMenuSubContent(props: ComponentProps<typeof DropdownMenuContent>) {
  const rest = omit(props, 'class', 'align', 'alignOffset', 'side', 'sideOffset')
  return (
    <DropdownMenuContent
      data-slot="dropdown-menu-sub-content"
      class={cn(dropdownMenuSubContentClassName, props.class)}
      align={props.align ?? 'start'}
      alignOffset={props.alignOffset ?? -3}
      side={props.side ?? 'right'}
      sideOffset={props.sideOffset ?? 0}
      {...rest}
    />
  )
}

function DropdownMenuCheckboxItem(
  props: Omit<MenuCheckboxItemProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'inset')
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      data-inset={props.inset?.toString()}
      class={cn(dropdownMenuCheckboxItemClassName, props.class)}
      {...rest}
    >
      <span
        class={dropdownMenuItemIndicatorClassName}
        data-slot="dropdown-menu-checkbox-item-indicator"
      >
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {props.children}
    </MenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioGroup(props: MenuRadioGroupProps) {
  return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />
}

function DropdownMenuRadioItem(
  props: Omit<MenuRadioItemProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'inset', 'value')
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      value={props.value}
      data-inset={props.inset?.toString()}
      class={cn(dropdownMenuRadioItemClassName, props.class)}
      {...rest}
    >
      <span
        class={dropdownMenuItemIndicatorClassName}
        data-slot="dropdown-menu-radio-item-indicator"
      >
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {props.children}
    </MenuPrimitive.RadioItem>
  )
}

function DropdownMenuSeparator(props: SeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      class={cn(dropdownMenuSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuShortcut(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      class={cn(dropdownMenuShortcutClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuLinkItem(props: ComponentProps<typeof MenuPrimitive.LinkItem>) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.LinkItem
      data-slot="dropdown-menu-link-item"
      class={cn(dropdownMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

const DropdownMenuFilterProvider = MenuPrimitive.FilterProvider

function DropdownMenuInput(props: ComponentProps<typeof MenuPrimitive.Input>) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.Input
      data-slot="dropdown-menu-input"
      class={cn(dropdownMenuInputClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuList(props: ComponentProps<typeof MenuPrimitive.List>) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.List
      data-slot="dropdown-menu-list"
      class={cn(dropdownMenuListClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuClear(props: ComponentProps<typeof MenuPrimitive.Clear>) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.Clear
      data-slot="dropdown-menu-clear"
      class={cn(dropdownMenuClearClassName, props.class)}
      {...rest}
    />
  )
}

function DropdownMenuEmpty(props: ComponentProps<typeof MenuPrimitive.Empty>) {
  const rest = omit(props, 'class')
  return (
    <MenuPrimitive.Empty
      data-slot="dropdown-menu-empty"
      class={cn(dropdownMenuEmptyClassName, props.class)}
      {...rest}
    />
  )
}

export {
  DropdownMenuEmpty,
  DropdownMenuClear,
  DropdownMenuList,
  DropdownMenuInput,
  DropdownMenuFilterProvider,
  DropdownMenuLinkItem,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
}
