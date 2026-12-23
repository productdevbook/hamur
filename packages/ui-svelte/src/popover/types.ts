import type { Snippet } from 'svelte'
import type { PopoverHandle } from '@hamur/ui-dom/popover'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'

export interface PopoverChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface PopoverRootActions {
  unmount: () => void
  close: () => void
}

export interface PopoverRootProps<Payload = unknown> {
  /** Whether the popover is initially open. To render a controlled popover, use `open`. */
  defaultOpen?: boolean | undefined
  /** Whether the popover is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Event handler called when the popover is opened or closed. */
  onOpenChange?: ((open: boolean, details: PopoverChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the popover is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes. Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the popover imperatively when called.
   */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Determines if the popover enters a modal state when open.
   * - `true`: user interaction is limited to the popover: document page scroll is locked, and
   *   pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the popover, but document page scroll is not
   *   locked and pointer interactions outside of it remain enabled.
   *
   * When `modal` is `true`, focus trapping is enabled only if `<Popover.Close>` is rendered
   * inside `<Popover.Popup>`.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether the popup is a short note that is read out when a press on the trigger opens it.
   * Focus stays on the trigger, the popup has the `note` role instead of `dialog`, and its text is
   * announced to screen readers. Only for text: use a plain popover when the popup has links,
   * buttons or fields.
   * @default false
   */
  announce?: boolean | undefined
  /** ID of the trigger that the popover is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the popover is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /** A handle to associate the popover with detached triggers. */
  handle?: PopoverHandle<Payload> | undefined
  /** The content of the popover. Receives the `payload` of the active trigger. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface PopoverTriggerState {
  /** Whether the trigger is currently disabled. */
  disabled: boolean
  /** Whether the popover is currently open and was opened by this trigger. */
  open: boolean
}

export interface PopoverTriggerProps extends PartProps<PopoverTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** A handle to associate the trigger with a popover. */
  handle?: PopoverHandle<any> | undefined
  /** Passed to `Popover.Root` children as `payload` when this trigger opens the popover. */
  payload?: unknown
  /** The id of the trigger. Also identifies it as the active trigger of a controlled popover. */
  id?: string | undefined
  /** Whether the popover should also open when the trigger is hovered. */
  openOnHover?: boolean | undefined
  /** How long to wait before the popover may be opened on hover, in milliseconds. */
  delay?: number | undefined
  /** How long to wait before closing the popover that was opened on hover, in milliseconds. */
  closeDelay?: number | undefined
}

export interface PopoverPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the popover is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface PopoverPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface PopoverPositionerProps
  extends PartProps<PopoverPositionerState>, AnchorPositioningProps {}

export interface PopoverPopupState {
  open: boolean
  side: string
  align: string
  transitionStatus: 'starting' | 'ending' | undefined
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
}

export interface PopoverPopupProps extends PartProps<PopoverPopupState> {
  /**
   * Determines the element to focus when the popover is opened.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` for the default behavior, or `false`/`undefined` to
   *   do nothing.
   */
  initialFocus?: any
  /**
   * Determines the element to focus when the popover is closed.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` for the default behavior, or `false`/`undefined` to
   *   do nothing.
   */
  finalFocus?: any
}

export interface PopoverArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface PopoverArrowProps extends PartProps<PopoverArrowState> {}

export interface PopoverBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface PopoverBackdropProps extends PartProps<PopoverBackdropState> {}

export interface PopoverViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
}

export interface PopoverViewportProps extends PartProps<PopoverViewportState> {}

export interface PopoverTitleProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface PopoverDescriptionProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface PopoverCloseProps extends PartProps<Record<string, never>> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}
