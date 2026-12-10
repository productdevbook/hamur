import type { Snippet } from 'svelte'
import type { PopconfirmConfirmDetails } from '@hamur/ui-core'
import type { PopconfirmHandle } from '@hamur/ui-dom/popconfirm'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'
import type {
  PopoverArrowProps,
  PopoverArrowState,
  PopoverChangeEventDetails,
  PopoverDescriptionProps,
  PopoverPopupProps,
  PopoverPopupState,
  PopoverPortalProps,
  PopoverPositionerState,
  PopoverRootActions,
  PopoverTitleProps,
  PopoverTriggerState,
} from '../popover/types'

export type { PopconfirmConfirmDetails }
export type PopconfirmChangeEventDetails = PopoverChangeEventDetails
export type PopconfirmRootActions = PopoverRootActions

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
   * - `'trap-focus'`: focus is trapped inside the popconfirm, but document page scroll is not
   *   locked and pointer interactions outside of it remain enabled.
   * @default 'trap-focus'
   */
  modal?: boolean | 'trap-focus' | undefined
  /** ID of the trigger that the popconfirm is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the popconfirm is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /** A handle to associate the popconfirm with detached triggers. */
  handle?: PopconfirmHandle<Payload> | undefined
  /** The content of the popconfirm. Receives the `payload` of the active trigger. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export type PopconfirmTriggerState = PopoverTriggerState

export interface PopconfirmTriggerProps extends PartProps<PopconfirmTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** A handle to associate the trigger with a popconfirm. */
  handle?: PopconfirmHandle<any> | undefined
  /** Passed to `Popconfirm.Root` children as `payload` when this trigger opens the popconfirm. */
  payload?: unknown
  /** The id of the trigger. Also identifies it as the active trigger of a controlled popconfirm. */
  id?: string | undefined
}

export interface PopconfirmPortalProps extends PopoverPortalProps {}

export type PopconfirmPositionerState = PopoverPositionerState

export interface PopconfirmPositionerProps
  extends PartProps<PopconfirmPositionerState>, AnchorPositioningProps {}

export interface PopconfirmPopupState extends PopoverPopupState {
  /** Whether the promise returned by `onConfirm` has not settled yet. */
  pending: boolean
}

export interface PopconfirmPopupProps
  extends PartProps<PopconfirmPopupState>, Pick<PopoverPopupProps, 'initialFocus' | 'finalFocus'> {}

export type PopconfirmArrowState = PopoverArrowState
export interface PopconfirmArrowProps extends PopoverArrowProps {}
export interface PopconfirmTitleProps extends PopoverTitleProps {}
export interface PopconfirmDescriptionProps extends PopoverDescriptionProps {}

export interface PopconfirmButtonState {
  /** Whether the button is disabled. */
  disabled: boolean
  /** Whether the promise returned by `onConfirm` has not settled yet. */
  pending: boolean
}

export type PopconfirmCancelState = PopconfirmButtonState
export type PopconfirmConfirmState = PopconfirmButtonState

export interface PopconfirmCancelProps extends PartProps<PopconfirmCancelState> {
  /** Whether the button ignores presses. */
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface PopconfirmConfirmProps extends PartProps<PopconfirmConfirmState> {
  /** Whether the button ignores presses. A pending confirm writes `aria-disabled` instead. */
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}
