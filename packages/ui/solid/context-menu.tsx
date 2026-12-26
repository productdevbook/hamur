import { omit } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-solid/context-menu'
import type { ContextMenuRootProps, ContextMenuTriggerProps } from '@hamur/ui-solid/context-menu'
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
  MenuSubmenuRootProps,
  MenuSubmenuTriggerProps,
} from '@hamur/ui-solid/menu'
import type { SeparatorProps } from '@hamur/ui-solid/separator'
import {
  contextMenuCheckboxItemClassName,
  contextMenuContentClassName,
  contextMenuContentPositionerClassName,
  contextMenuItemClassName,
  contextMenuItemIndicatorClassName,
  contextMenuLabelClassName,
  contextMenuRadioItemClassName,
  contextMenuSeparatorClassName,
  contextMenuShortcutClassName,
  contextMenuSubContentClassName,
  contextMenuSubTriggerClassName,
  contextMenuSubTriggerIconClassName,
  contextMenuTriggerClassName,
} from '../styles/context-menu.ts'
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

function ContextMenu(props: ContextMenuRootProps) {
  return <ContextMenuPrimitive.Root data-slot="context-menu" {...props} />
}

function ContextMenuPortal(props: MenuPortalProps) {
  return <ContextMenuPrimitive.Portal data-slot="context-menu-portal" {...props} />
}

function ContextMenuTrigger(props: ContextMenuTriggerProps) {
  const rest = omit(props, 'class')
  return (
    <ContextMenuPrimitive.Trigger
      data-slot="context-menu-trigger"
      class={cn(contextMenuTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function ContextMenuContent(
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
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.Positioner
        class={contextMenuContentPositionerClassName}
        align={props.align ?? 'start'}
        alignOffset={props.alignOffset ?? 4}
        side={props.side ?? 'right'}
        sideOffset={props.sideOffset ?? 0}
        {...props.positionerProps}
      >
        <ContextMenuPrimitive.Popup
          data-slot="context-menu-content"
          class={cn(contextMenuContentClassName, props.class)}
          {...rest}
        />
      </ContextMenuPrimitive.Positioner>
    </ContextMenuPrimitive.Portal>
  )
}

function ContextMenuGroup(props: MenuGroupProps) {
  return <ContextMenuPrimitive.Group data-slot="context-menu-group" {...props} />
}

function ContextMenuLabel(
  props: MenuGroupLabelProps & {
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'inset')
  return (
    <ContextMenuPrimitive.GroupLabel
      data-slot="context-menu-label"
      data-inset={props.inset?.toString()}
      class={cn(contextMenuLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ContextMenuItem(
  props: MenuItemProps & {
    inset?: boolean
    variant?: 'default' | 'destructive'
  },
) {
  const rest = omit(props, 'class', 'inset', 'variant')
  return (
    <ContextMenuPrimitive.Item
      data-slot="context-menu-item"
      data-inset={props.inset?.toString()}
      data-variant={props.variant ?? 'default'}
      class={cn(contextMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

function ContextMenuSub(props: MenuSubmenuRootProps) {
  return <ContextMenuPrimitive.SubmenuRoot data-slot="context-menu-sub" {...props} />
}

// The children of the sub-trigger and of the checkbox and radio items go in beside their icons, so
// they are elements, not functions of the part's state.
function ContextMenuSubTrigger(
  props: Omit<MenuSubmenuTriggerProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'inset', 'children')
  return (
    <ContextMenuPrimitive.SubmenuTrigger
      data-slot="context-menu-sub-trigger"
      data-inset={props.inset?.toString()}
      class={cn(contextMenuSubTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <ChevronRightIcon class={contextMenuSubTriggerIconClassName} />
    </ContextMenuPrimitive.SubmenuTrigger>
  )
}

function ContextMenuSubContent(props: ComponentProps<typeof ContextMenuContent>) {
  return (
    <ContextMenuContent
      data-slot="context-menu-sub-content"
      class={contextMenuSubContentClassName}
      side="right"
      {...props}
    />
  )
}

function ContextMenuCheckboxItem(
  props: Omit<MenuCheckboxItemProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'inset')
  return (
    <ContextMenuPrimitive.CheckboxItem
      data-slot="context-menu-checkbox-item"
      data-inset={props.inset?.toString()}
      class={cn(contextMenuCheckboxItemClassName, props.class)}
      {...rest}
    >
      <span class={contextMenuItemIndicatorClassName}>
        <ContextMenuPrimitive.CheckboxItemIndicator>
          <CheckIcon />
        </ContextMenuPrimitive.CheckboxItemIndicator>
      </span>
      {props.children}
    </ContextMenuPrimitive.CheckboxItem>
  )
}

function ContextMenuRadioGroup(props: MenuRadioGroupProps) {
  return <ContextMenuPrimitive.RadioGroup data-slot="context-menu-radio-group" {...props} />
}

function ContextMenuRadioItem(
  props: Omit<MenuRadioItemProps, 'children'> & {
    children?: JSX.Element
    inset?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'inset', 'value')
  return (
    <ContextMenuPrimitive.RadioItem
      data-slot="context-menu-radio-item"
      value={props.value}
      data-inset={props.inset?.toString()}
      class={cn(contextMenuRadioItemClassName, props.class)}
      {...rest}
    >
      <span class={contextMenuItemIndicatorClassName}>
        <ContextMenuPrimitive.RadioItemIndicator>
          <CheckIcon />
        </ContextMenuPrimitive.RadioItemIndicator>
      </span>
      {props.children}
    </ContextMenuPrimitive.RadioItem>
  )
}

function ContextMenuSeparator(props: SeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <ContextMenuPrimitive.Separator
      data-slot="context-menu-separator"
      class={cn(contextMenuSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function ContextMenuShortcut(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return (
    <span
      data-slot="context-menu-shortcut"
      class={cn(contextMenuShortcutClassName, props.class)}
      {...rest}
    />
  )
}

function ContextMenuLinkItem(props: ComponentProps<typeof ContextMenuPrimitive.LinkItem>) {
  const rest = omit(props, 'class')
  return (
    <ContextMenuPrimitive.LinkItem
      data-slot="context-menu-link-item"
      class={cn(contextMenuItemClassName, props.class)}
      {...rest}
    />
  )
}

export {
  ContextMenuLinkItem,
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
}
