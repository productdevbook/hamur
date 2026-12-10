import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SpotlightHandle } from '@hamur/ui-dom/spotlight'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './SpotlightRoot'

export interface SpotlightTriggerState {
  /** Whether the trigger is currently disabled. */
  disabled: boolean
  /** Whether the spotlight is currently open and was opened by this trigger. */
  open: boolean
}

export interface SpotlightTriggerProps<Payload = unknown> extends PartProps<SpotlightTriggerState> {
  /**
   * A handle to associate the trigger with a spotlight.
   * Can be created with the Spotlight.createHandle() method.
   */
  handle?: SpotlightHandle<Payload> | undefined
  /** A payload to pass to the spotlight when it is opened. */
  payload?: Payload | undefined
  /**
   * ID of the trigger. In addition to being forwarded to the rendered element,
   * it is also used to specify the active trigger for the spotlight in controlled mode (with the SpotlightRoot `triggerId` prop).
   */
  id?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that opens the spotlight.
 * Renders a `<button>` element.
 */
export function SpotlightTrigger<Payload = unknown>(
  props: SpotlightTriggerProps<Payload>,
): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}
