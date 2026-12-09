'use client'
import type * as React from 'react'
import type { PopconfirmConfirmDetails, REASONS } from '@hamur/ui-core'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import type { PopconfirmHandle } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIChangeEventDetails,
  PayloadChildRenderFunction,
} from '../../internals/primitive-popup'

/**
 * Groups all parts of the popconfirm.
 * Doesn't render its own HTML element.
 */
export const PopconfirmRoot = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')
  .Root as <Payload = unknown>(props: PopconfirmRoot.Props<Payload>) => React.JSX.Element

export interface PopconfirmRootState {}

export interface PopconfirmRootProps<Payload = unknown> {
  /**
   * Whether the popconfirm is initially open.
   *
   * To render a controlled popconfirm, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the popconfirm is currently open.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the popconfirm is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: PopconfirmRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popconfirm is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Called when Confirm is pressed.
   * A returned promise keeps the popup open and pending until it settles: it closes when the
   * promise fulfils, unless `details.cancel()` was called, and stays open when it rejects.
   * Without `onConfirm`, a press closes the popup.
   */
  onConfirm?: ((details: PopconfirmRoot.ConfirmDetails<Payload>) => unknown) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the popconfirm after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the popconfirm completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the popconfirm imperatively when called.
   */
  actionsRef?: React.RefObject<PopconfirmRoot.Actions | null> | undefined
  /**
   * Determines if the popconfirm enters a modal state when open.
   * - `true`: user interaction is limited to the popconfirm: document page scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the popconfirm and the rest of the page is hidden from assistive technology, but document page scroll is not locked and pointer interactions outside of it remain enabled.
   * @default 'trap-focus'
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * ID of the trigger that the popconfirm is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled popconfirm.
   * There's no need to specify this prop when the popconfirm is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the popconfirm is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open popconfirm.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * A handle to associate the popconfirm with a trigger.
   * If specified, allows external triggers to control the popconfirm's open state.
   */
  handle?: PopconfirmHandle<Payload> | undefined
  /**
   * The content of the popconfirm.
   * This can be a regular React node or a render function that receives the `payload` of the active trigger.
   */
  children?: React.ReactNode | PayloadChildRenderFunction<Payload>
}

export interface PopconfirmRootActions {
  unmount: () => void
  close: () => void
}

export type PopconfirmRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut
  | typeof REASONS.cancelPress
  | typeof REASONS.confirmPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none
export type PopconfirmRootChangeEventDetails =
  BaseUIChangeEventDetails<PopconfirmRoot.ChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }

export type PopconfirmRootConfirmDetails<Payload = unknown> = PopconfirmConfirmDetails<Payload>

export namespace PopconfirmRoot {
  export type State = PopconfirmRootState
  export type Props<Payload = unknown> = PopconfirmRootProps<Payload>
  export type Actions = PopconfirmRootActions
  export type ChangeEventReason = PopconfirmRootChangeEventReason
  export type ChangeEventDetails = PopconfirmRootChangeEventDetails
  export type ConfirmDetails<Payload = unknown> = PopconfirmRootConfirmDetails<Payload>
}
