import { createComponent, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PopconfirmHandle } from '@hamur/ui-dom/popconfirm'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopconfirmRoot'

export interface PopconfirmTriggerState {
  /** Whether the trigger is currently disabled. */
  disabled: boolean
  /** Whether the popconfirm is currently open and was opened by this trigger. */
  open: boolean
}

export interface PopconfirmTriggerProps<
  Payload = unknown,
> extends PartProps<PopconfirmTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** A handle to associate the trigger with a popconfirm. */
  handle?: PopconfirmHandle<Payload> | undefined
  /** Passed to `Popconfirm.Root` children as `payload` when this trigger opens the popconfirm. */
  payload?: Payload | undefined
  /** The id of the trigger. Also identifies it as the active trigger of a controlled popconfirm. */
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A button that opens the popconfirm when pressed.
 * Renders a `<button>` element.
 */
export function PopconfirmTrigger<Payload = unknown>(
  props: PopconfirmTriggerProps<Payload>,
): JSX.Element {
  return createComponent(parts.Trigger, omit(props, 'openOnHover', 'delay', 'closeDelay') as never)
}
