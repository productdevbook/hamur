import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TourHandle } from '@hamur/ui-dom/tour-primitive'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'

export interface TourTriggerState {
  /** Whether the tour is running. */
  open: boolean
  /** Whether the trigger is disabled. */
  disabled: boolean
}

export interface TourTriggerProps extends PartProps<TourTriggerState> {
  /** The id of the step the tour starts at when this trigger opens it. */
  step?: string | undefined
  /** A handle to associate the trigger with a tour rendered elsewhere. */
  handle?: TourHandle | undefined
  /**
   * Whether the trigger ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  /** ID of the trigger. */
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A button that starts the tour.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourTrigger(props: TourTriggerProps): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}

export namespace TourTrigger {
  export type State = TourTriggerState
  export type Props = TourTriggerProps
}
