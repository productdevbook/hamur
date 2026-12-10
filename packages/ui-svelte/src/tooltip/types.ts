import type { Snippet } from 'svelte'
import type { TooltipHandle } from '@hamur/ui-dom/tooltip'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'

export interface TooltipChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export type TrackCursorAxis = 'none' | 'x' | 'y' | 'both'

export interface TooltipProviderProps {
  /** How long to wait before opening a tooltip, in milliseconds. */
  delay?: number | undefined
  /** How long to wait before closing a tooltip, in milliseconds. */
  closeDelay?: number | undefined
  /**
   * Another tooltip will open instantly if the previous tooltip is closed within this timeout,
   * in milliseconds.
   * @default 400
   */
  timeout?: number | undefined
  children?: Snippet | undefined
}

export type TooltipProviderRootProps = TooltipProviderProps

export interface TooltipRootActions {
  unmount: () => void
  close: () => void
}

export interface TooltipRootProps<Payload = unknown> {
  /** Whether the tooltip is initially open. To render a controlled tooltip, use `open`. */
  defaultOpen?: boolean | undefined
  /** Whether the tooltip is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Event handler called when the tooltip is opened or closed. */
  onOpenChange?: ((open: boolean, details: TooltipChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the tooltip is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes. Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the tooltip imperatively when called.
   */
  actionsRef?: { current: TooltipRootActions | null } | undefined
  /** Whether the tooltip is disabled. */
  disabled?: boolean | undefined
  /**
   * Whether the tooltip contents can be hovered without closing the tooltip.
   * @default false
   */
  disableHoverablePopup?: boolean | undefined
  /**
   * Determines which axis the tooltip should track the cursor on.
   * @default 'none'
   */
  trackCursorAxis?: TrackCursorAxis | undefined
  /** ID of the trigger that the tooltip is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the tooltip is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /** A handle to associate the tooltip with detached triggers. */
  handle?: TooltipHandle<Payload> | undefined
  /** The content of the tooltip. Receives the `payload` of the active trigger. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface TooltipTriggerState {
  /** Whether the tooltip is currently open and was opened by this trigger. */
  open: boolean
}

export interface TooltipTriggerProps extends PartProps<TooltipTriggerState> {
  /** A handle to associate the trigger with a tooltip. */
  handle?: TooltipHandle<any> | undefined
  /** Passed to `Tooltip.Root` children as `payload` when this trigger opens the tooltip. */
  payload?: unknown
  /** Whether the tooltip is disabled for this trigger. */
  disabled?: boolean | undefined
  /** How long to wait before opening the tooltip, in milliseconds. */
  delay?: number | undefined
  /**
   * Whether the tooltip should close when this trigger is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
  /** How long to wait before closing the tooltip, in milliseconds. */
  closeDelay?: number | undefined
  /** The id of the trigger. Also identifies it as the active trigger of a controlled tooltip. */
  id?: string | undefined
}

export interface TooltipPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the tooltip is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface TooltipPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface TooltipPositionerProps
  extends PartProps<TooltipPositionerState>, AnchorPositioningProps {}

export interface TooltipPopupState {
  open: boolean
  side: string
  align: string
  instant: 'delay' | 'dismiss' | 'focus' | undefined
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TooltipPopupProps extends PartProps<TooltipPopupState> {}

export interface TooltipArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TooltipArrowProps extends PartProps<TooltipArrowState> {}

export interface TooltipViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TooltipViewportProps extends PartProps<TooltipViewportState> {}
