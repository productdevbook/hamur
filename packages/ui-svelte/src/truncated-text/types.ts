import type { Snippet } from 'svelte'
import type { TruncatedTextChangeEventDetails as TruncatedChangeDetails } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'
import type {
  TooltipArrowProps,
  TooltipArrowState,
  TooltipChangeEventDetails,
  TooltipPopupProps,
  TooltipPopupState,
  TooltipPortalProps,
  TooltipPositionerState,
  TooltipRootActions,
} from '../tooltip/types'

export type TruncatedTextChangeEventDetails = TooltipChangeEventDetails
export type TruncatedTextTruncatedChangeEventDetails = TruncatedChangeDetails
export type TruncatedTextRootActions = TooltipRootActions

export interface TruncatedTextRootProps<Payload = unknown> {
  /**
   * Where the text is cut. `middle` keeps the last `endLength` characters and needs a string.
   * @default 'end'
   */
  truncate?: 'end' | 'middle' | undefined
  /**
   * The lines shown before the cut. Only with `truncate="end"`.
   * @default 1
   */
  lines?: number | undefined
  /**
   * The characters always kept at the end with `truncate="middle"`.
   * @default 8
   */
  endLength?: number | undefined
  /**
   * Whether the Text is a tab stop while its text is cut. A Text that is a control, or sits
   * inside one, never adds a tab stop.
   * @default true
   */
  focusable?: boolean | undefined
  /**
   * Called when the text becomes cut, or fits again.
   */
  onTruncatedChange?:
    | ((truncated: boolean, details: TruncatedTextTruncatedChangeEventDetails) => void)
    | undefined
  /**
   * Whether the tooltip is initially open. It opens only while the text is cut.
   *
   * To render a controlled tooltip, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the tooltip is currently open. It shows only while the text is cut.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the tooltip is opened or closed.
   */
  onOpenChange?: ((open: boolean, details: TruncatedTextChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the tooltip is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the tooltip after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the tooltip.
   */
  actionsRef?: { current: TruncatedTextRootActions | null } | undefined
  /**
   * Whether the tooltip is disabled. The text is still cut, and the Text is no tab stop.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the tooltip closes when the pointer leaves the Text for the popup.
   * @default false
   */
  disableHoverablePopup?: boolean | undefined
  /**
   * The axis on which the tooltip follows the cursor.
   * @default 'none'
   */
  trackCursorAxis?: 'none' | 'x' | 'y' | 'both' | undefined
  /** The parts. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface TruncatedTextTextState {
  /** Whether the text is cut. */
  truncated: boolean
  /** Whether the tooltip is open. */
  open: boolean
}

export interface TruncatedTextTextProps extends PartProps<TruncatedTextTextState> {
  /**
   * The whole string, where the component cannot read it from the children. Needed with `truncate="middle"`.
   */
  text?: string | undefined
  /**
   * How long to wait before opening the tooltip on hover. Specified in milliseconds.
   * @default 600
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the tooltip. Specified in milliseconds.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * Whether the tooltip closes when the Text is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
}

export interface TruncatedTextPortalProps extends TooltipPortalProps {}

export type TruncatedTextPositionerState = TooltipPositionerState

export interface TruncatedTextPositionerProps
  extends PartProps<TruncatedTextPositionerState>, AnchorPositioningProps {}

export type TruncatedTextPopupState = TooltipPopupState
export interface TruncatedTextPopupProps extends TooltipPopupProps {}
export type TruncatedTextArrowState = TooltipArrowState
export interface TruncatedTextArrowProps extends TooltipArrowProps {}
