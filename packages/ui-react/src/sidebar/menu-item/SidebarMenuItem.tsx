'use client'
import type * as React from 'react'
import * as ReactDOM from 'react-dom'
import {
  sidebarMenuItemPrimitive,
  sidebarMenuItemTags,
  sidebarPrimitive,
} from '@hamur/ui-dom/sidebar'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'

export const sidebarMenuItemParts = createParts(sidebarMenuItemPrimitive, sidebarMenuItemTags)
const ItemRoot = sidebarMenuItemParts.Root as React.FC<
  SidebarMenuItem.Props & { sidebar: unknown; renderer: object }
>
const RENDERER = { flushSync: ReactDOM.flushSync }

/**
 * One item of a menu: its MenuButton, and an optional MenuAction, SubmenuTrigger and Submenu.
 * `data-current-within` marks a closed item whose submenu holds the current page.
 * Renders an `<li>` element.
 */
export function SidebarMenuItem(componentProps: SidebarMenuItem.Props) {
  const sidebar = useRootInstance(instanceContext(sidebarPrimitive), 'Sidebar')
  return <ItemRoot {...componentProps} sidebar={sidebar} renderer={RENDERER} />
}

export interface SidebarMenuItemState {
  /**
   * Whether the submenu is shown: inline, or as the rail's flyout.
   */
  open: boolean
  /**
   * Whether the item's button is the current page.
   */
  active: boolean
  /**
   * Whether the sidebar is the rail.
   */
  rail: boolean
}

export interface SidebarMenuItemProps extends BaseUIComponentProps<'li', SidebarMenuItemState> {
  /**
   * Whether the inline submenu is shown. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the inline submenu is initially shown.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the SubmenuTrigger shows or hides the inline submenu.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: SidebarMenuItemChangeEventDetails) => void)
    | undefined
}

export type SidebarMenuItemChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none
export type SidebarMenuItemChangeEventDetails =
  BaseUIChangeEventDetails<SidebarMenuItemChangeEventReason>

export namespace SidebarMenuItem {
  export type State = SidebarMenuItemState
  export type Props = SidebarMenuItemProps
  export type ChangeEventReason = SidebarMenuItemChangeEventReason
  export type ChangeEventDetails = SidebarMenuItemChangeEventDetails
}

export interface SidebarMenuButtonState {
  /**
   * Whether the button is the current page.
   */
  active: boolean
  /**
   * Whether the sidebar is the rail.
   */
  rail: boolean
}

/**
 * The item's link, named by its MenuLabel and described by its MenuBadge; `aria-current="page"`
 * while `active`. Use `render` for a router's link, or a `<button>`.
 * Renders an `<a>` element.
 */
export const SidebarMenuButton = sidebarMenuItemParts.Button as unknown as (
  props: SidebarMenuButton.Props,
) => React.JSX.Element

export interface SidebarMenuButtonProps extends BaseUIComponentProps<'a', SidebarMenuButtonState> {
  /**
   * Whether the item is the current page.
   * @default false
   */
  active?: boolean | undefined
}

export namespace SidebarMenuButton {
  export type State = SidebarMenuButtonState
  export type Props = SidebarMenuButtonProps
}

export interface SidebarMenuPartState {
  /**
   * Whether the sidebar is the rail.
   */
  rail: boolean
}

/**
 * The text of the item; hide it in the rail with CSS, it still names the button.
 * Renders a `<span>` element.
 */
export const SidebarMenuLabel = sidebarMenuItemParts.Label as unknown as (
  props: SidebarMenuLabel.Props,
) => React.JSX.Element

export interface SidebarMenuLabelProps extends BaseUIComponentProps<'span', SidebarMenuPartState> {}

export namespace SidebarMenuLabel {
  export type State = SidebarMenuPartState
  export type Props = SidebarMenuLabelProps
}

/**
 * A count or status of the item; it describes the button.
 * Renders a `<span>` element.
 */
export const SidebarMenuBadge = sidebarMenuItemParts.Badge as unknown as (
  props: SidebarMenuBadge.Props,
) => React.JSX.Element

export interface SidebarMenuBadgeProps extends BaseUIComponentProps<'span', SidebarMenuPartState> {}

export namespace SidebarMenuBadge {
  export type State = SidebarMenuPartState
  export type Props = SidebarMenuBadgeProps
}

/**
 * A button for an action of the item, beside its MenuButton. Hidden in the rail.
 * Renders a `<button>` element.
 */
export const SidebarMenuAction = sidebarMenuItemParts.Action as unknown as (
  props: SidebarMenuAction.Props,
) => React.JSX.Element

export interface SidebarMenuActionProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SidebarMenuPartState> {}

export namespace SidebarMenuAction {
  export type State = SidebarMenuPartState
  export type Props = SidebarMenuActionProps
}

/**
 * A button that shows and hides the item's Submenu: inline while expanded, a flyout in the rail.
 * Renders a `<button>` element.
 */
export const SidebarSubmenuTrigger = sidebarMenuItemParts.SubmenuTrigger as unknown as (
  props: SidebarSubmenuTrigger.Props,
) => React.JSX.Element

export interface SidebarSubmenuTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SidebarMenuItemState> {}

export namespace SidebarSubmenuTrigger {
  export type State = SidebarMenuItemState
  export type Props = SidebarSubmenuTriggerProps
}

export interface SidebarSubmenuState {
  /**
   * Whether the submenu is shown.
   */
  open: boolean
  /**
   * Whether the submenu is the rail's flyout.
   */
  flyout: boolean
}

/**
 * The nested items of the item, around a Menu. In the rail it is a flyout placed by
 * `--sidebar-flyout-top` and `--sidebar-flyout-left`.
 * Renders a `<div>` element.
 */
export const SidebarSubmenu = sidebarMenuItemParts.Submenu as unknown as (
  props: SidebarSubmenu.Props,
) => React.JSX.Element

export interface SidebarSubmenuProps extends BaseUIComponentProps<'div', SidebarSubmenuState> {
  /**
   * Allows the browser's built-in page search to find and expand the hidden items.
   * @default true
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while it is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace SidebarSubmenu {
  export type State = SidebarSubmenuState
  export type Props = SidebarSubmenuProps
}
