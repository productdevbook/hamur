import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PreviewCardHandle } from '@hamur/ui-dom/preview-card'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PreviewCardRoot'

export interface PreviewCardTriggerState {
  /** Whether the preview card is currently open and was opened by this trigger. */
  open: boolean
}

export interface PreviewCardTriggerProps<
  Payload = unknown,
> extends PartProps<PreviewCardTriggerState> {
  /** A handle to associate the trigger with a preview card. */
  handle?: PreviewCardHandle<Payload> | undefined
  /** Passed to `PreviewCard.Root` children as `payload` when this trigger opens the card. */
  payload?: Payload | undefined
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
  [attribute: string]: any
}

/**
 * A link that opens the preview card.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardTrigger<Payload = unknown>(
  props: PreviewCardTriggerProps<Payload>,
): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}
