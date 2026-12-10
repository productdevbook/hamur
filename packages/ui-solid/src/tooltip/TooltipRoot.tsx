import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { tooltipPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import type { TooltipHandle } from '@hamur/ui-dom/tooltip'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { TooltipChangeEventDetails, TrackCursorAxis } from './context'

export const parts = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip')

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
  /** The content of the tooltip: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the tooltip.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipRoot<Payload = unknown>(props: TooltipRootProps<Payload>): JSX.Element {
  return createComponent(parts.Root, props as never)
}
