import { createComponent, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import type { TooltipHandle } from '@hamur/ui-dom/tooltip'
import { instanceContext } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TooltipRoot'

export interface TooltipTriggerState {
  /** Whether the tooltip is currently open and was opened by this trigger. */
  open: boolean
}

export interface TooltipTriggerProps<Payload = unknown> extends PartProps<TooltipTriggerState> {
  /** A handle to associate the trigger with a tooltip. */
  handle?: TooltipHandle<Payload> | undefined
  /** Passed to `Tooltip.Root` children as `payload` when this trigger opens the tooltip. */
  payload?: Payload | undefined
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
  [attribute: string]: any
}

/**
 * An element to attach the tooltip to.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipTrigger<Payload = unknown>(
  props: TooltipTriggerProps<Payload>,
): JSX.Element {
  const provider = useContext(instanceContext(tooltipProviderPrimitive))
  return createComponent(parts.Trigger, merge(props, { provider }) as never)
}
