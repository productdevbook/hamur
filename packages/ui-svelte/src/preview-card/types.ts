import type { Snippet } from 'svelte'
import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { PreviewCardHandle } from '@hamur/ui-dom/preview-card'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'

export interface PreviewCardChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface PreviewCardRootActions {
  unmount: () => void
  close: () => void
}

export interface PreviewCardRootProps<Payload = unknown> {
  /** Whether the preview card is initially open. To render a controlled preview card, use `open`. */
  defaultOpen?: boolean | undefined
  /** Whether the preview card is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Event handler called when the preview card is opened or closed. */
  onOpenChange?: ((open: boolean, details: PreviewCardChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the preview card is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes. Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the preview card imperatively when called.
   */
  actionsRef?: { current: PreviewCardRootActions | null } | undefined
  /** ID of the trigger that the preview card is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the preview card is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /** A handle to associate the preview card with detached triggers. */
  handle?: PreviewCardHandle<Payload> | undefined
  /** The content of the preview card. Receives the `payload` of the active trigger. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface PreviewCardTriggerState {
  /** Whether the preview card is currently open and was opened by this trigger. */
  open: boolean
}

export interface PreviewCardTriggerProps
  extends
    PartProps<PreviewCardTriggerState>,
    Pick<HTMLAnchorAttributes, 'href' | 'target' | 'rel' | 'download'> {
  /** A handle to associate the trigger with a preview card. */
  handle?: PreviewCardHandle<any> | undefined
  /** Passed to `PreviewCard.Root` children as `payload` when this trigger opens the card. */
  payload?: unknown
  /**
   * How long to wait before the preview card opens, in milliseconds.
   * @default 600
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the preview card, in milliseconds.
   * @default 300
   */
  closeDelay?: number | undefined
  /** The id of the trigger. Also identifies it as the active trigger of a controlled card. */
  id?: string | undefined
}

export interface PreviewCardPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the preview card is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface PreviewCardPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface PreviewCardPositionerProps
  extends PartProps<PreviewCardPositionerState>, AnchorPositioningProps {}

export interface PreviewCardPopupState {
  open: boolean
  side: string
  align: string
  instant: 'dismiss' | 'focus' | undefined
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface PreviewCardPopupProps extends PartProps<PreviewCardPopupState> {}

export interface PreviewCardArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface PreviewCardArrowProps extends PartProps<PreviewCardArrowState> {}

export interface PreviewCardBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface PreviewCardBackdropProps extends PartProps<PreviewCardBackdropState> {}

export interface PreviewCardViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'dismiss' | 'focus' | undefined
}

export interface PreviewCardViewportProps extends PartProps<PreviewCardViewportState> {}
