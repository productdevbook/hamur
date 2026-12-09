import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PopconfirmConfirmDetails } from '@hamur/ui-core'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import type { PopconfirmHandle } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { PopoverChangeEventDetails } from '../popover/context'

export const parts = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')

export interface PopconfirmRootActions {
  unmount: () => void
  close: () => void
}

export type PopconfirmChangeEventDetails = PopoverChangeEventDetails

export interface PopconfirmRootProps<Payload = unknown> {
  /** Whether the popconfirm is initially open. To render a controlled popconfirm, use `open`. */
  defaultOpen?: boolean | undefined
  /** Whether the popconfirm is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Event handler called when the popconfirm is opened or closed. */
  onOpenChange?: ((open: boolean, details: PopconfirmChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the popconfirm is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Called when Confirm is pressed.
   * A returned promise keeps the popup open and pending until it settles: it closes when the
   * promise fulfils, unless `details.cancel()` was called, and stays open when it rejects.
   * Without `onConfirm`, a press closes the popup.
   */
  onConfirm?: ((details: PopconfirmConfirmDetails<Payload>) => unknown) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes. Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the popconfirm imperatively when called.
   */
  actionsRef?: { current: PopconfirmRootActions | null } | undefined
  /**
   * Determines if the popconfirm enters a modal state when open.
   * - `true`: user interaction is limited to the popconfirm: document page scroll is locked, and
   *   pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the popconfirm and the rest of the page is hidden
   *   from assistive technology, but document page scroll is not locked and pointer interactions
   *   outside of it remain enabled.
   * @default 'trap-focus'
   */
  modal?: boolean | 'trap-focus' | undefined
  /** ID of the trigger that the popconfirm is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the popconfirm is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /** A handle to associate the popconfirm with detached triggers. */
  handle?: PopconfirmHandle<Payload> | undefined
  /** The content of the popconfirm: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the popconfirm.
 * Doesn't render its own HTML element.
 */
export function PopconfirmRoot<Payload = unknown>(
  props: PopconfirmRootProps<Payload>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}
