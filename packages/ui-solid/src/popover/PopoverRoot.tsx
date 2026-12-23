import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import type { PopoverHandle } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { PopoverChangeEventDetails } from './context'

export const parts = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')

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
  /** The content of the popover: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the popover.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverRoot<Payload = unknown>(props: PopoverRootProps<Payload>): JSX.Element {
  return createComponent(parts.Root, props as never)
}
