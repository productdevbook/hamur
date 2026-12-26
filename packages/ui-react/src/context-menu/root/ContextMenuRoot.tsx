'use client'
import * as React from 'react'
import { contextMenuPrimitive, contextMenuTags } from '@hamur/ui-dom/menu-base'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { Menu } from '../../menu'
import { MenuRootWith } from '../../menu/root/MenuRoot'
import type { MenuRoot } from '../../menu/root/MenuRoot'
import type { BaseUIChangeEventDetails } from '../../types'

export const contextMenuParts = anchoredPopupParts(
  contextMenuPrimitive,
  contextMenuTags,
  'ContextMenu',
)

/**
 * A component that creates a context menu activated by right clicking or long pressing.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function ContextMenuRoot(props: ContextMenuRoot.Props): React.JSX.Element {
  return <MenuRootWith {...props} Root={contextMenuParts.Root} kind="context-menu" />
}

export interface ContextMenuRootState {}

export interface ContextMenuRootProps extends Omit<
  Menu.Root.Props,
  // Context Menu has no detached-trigger support (it opens from a right-click/long-press
  // area, not a registered trigger), so these inherited props are not applicable.
  | 'handle'
  | 'triggerId'
  | 'defaultTriggerId'
  | 'modal'
  | 'openOnHover'
  | 'delay'
  | 'closeDelay'
  | 'closeParentOnEsc'
  | 'onOpenChange'
  | 'actionsRef'
  // Context Menu opens from a pointer position rather than a registered trigger, so the
  // render-function form of `children` (which receives the active trigger's payload) is not applicable.
  | 'children'
> {
  /**
   * Event handler called when the menu is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: ContextMenuRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the menu after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the menu completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the menu imperatively when called.
   */
  actionsRef?: React.RefObject<ContextMenuRoot.Actions | null> | undefined
  /**
   * @ignore
   * @deprecated This prop has no effect on Context Menu.
   */
  closeParentOnEsc?: Menu.Root.Props['closeParentOnEsc'] | undefined
  children?: React.ReactNode | undefined
}

export type ContextMenuRootActions = MenuRoot.Actions
export type ContextMenuRootChangeEventReason = MenuRoot.ChangeEventReason
export type ContextMenuRootChangeEventDetails =
  BaseUIChangeEventDetails<ContextMenuRoot.ChangeEventReason>

export namespace ContextMenuRoot {
  export type State = ContextMenuRootState
  export type Props = ContextMenuRootProps
  export type Actions = ContextMenuRootActions
  export type ChangeEventReason = ContextMenuRootChangeEventReason
  export type ChangeEventDetails = ContextMenuRootChangeEventDetails
}
