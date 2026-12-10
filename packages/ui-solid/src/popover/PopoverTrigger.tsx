import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PopoverHandle } from '@hamur/ui-dom/popover'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverTriggerState {
  /** Whether the trigger is currently disabled. */
  disabled: boolean
  /** Whether the popover is currently open and was opened by this trigger. */
  open: boolean
}

export interface PopoverTriggerProps<Payload = unknown> extends PartProps<PopoverTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** A handle to associate the trigger with a popover. */
  handle?: PopoverHandle<Payload> | undefined
  /** Passed to `Popover.Root` children as `payload` when this trigger opens the popover. */
  payload?: Payload | undefined
  /** The id of the trigger. Also identifies it as the active trigger of a controlled popover. */
  id?: string | undefined
  /** Whether the popover should also open when the trigger is hovered. */
  openOnHover?: boolean | undefined
  /** How long to wait before the popover may be opened on hover, in milliseconds. */
  delay?: number | undefined
  /** How long to wait before closing the popover that was opened on hover, in milliseconds. */
  closeDelay?: number | undefined
  [attribute: string]: any
}

/**
 * A button that opens the popover.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverTrigger<Payload = unknown>(
  props: PopoverTriggerProps<Payload>,
): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}
