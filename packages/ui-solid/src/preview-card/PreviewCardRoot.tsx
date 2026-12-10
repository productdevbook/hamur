import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { previewCardPrimitive, previewCardTags } from '@hamur/ui-dom/preview-card'
import type { PreviewCardHandle } from '@hamur/ui-dom/preview-card'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { PreviewCardChangeEventDetails } from './context'

export const parts = anchoredPopupParts(previewCardPrimitive, previewCardTags, 'PreviewCard')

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
  /** The content of the preview card: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the preview card.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardRoot<Payload = unknown>(
  props: PreviewCardRootProps<Payload>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}
