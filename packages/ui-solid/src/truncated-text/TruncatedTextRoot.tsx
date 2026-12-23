import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TruncatedTextChangeEventDetails } from '@hamur/ui-core'
import { truncatedTextPrimitive, truncatedTextTags } from '@hamur/ui-dom/truncated-text'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { TooltipChangeEventDetails } from '../tooltip/context'

export const parts = anchoredPopupParts(truncatedTextPrimitive, truncatedTextTags, 'TruncatedText')

export interface TruncatedTextRootActions {
  unmount: () => void
  close: () => void
}

export interface TruncatedTextRootProps {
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
    | ((truncated: boolean, details: TruncatedTextChangeEventDetails) => void)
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
  onOpenChange?: ((open: boolean, details: TooltipChangeEventDetails) => void) | undefined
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
  children?: JSX.Element
}

/**
 * Groups all parts of the truncated text.
 * Doesn't render its own HTML element.
 */
export function TruncatedTextRoot(props: TruncatedTextRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}
