import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts, withTourText } from './TourRoot'

export interface TourPreviousState {
  /** Whether the shown step is the first, where the button does nothing. */
  disabled: boolean
}

export interface TourPreviousProps extends PartProps<TourPreviousState> {
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the button stays focusable on the first step, where it is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that shows the previous step. On the first step it is `aria-disabled` and stays
 * focusable.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourPrevious(props: TourPreviousProps): JSX.Element {
  return createComponent(parts.Previous, withTourText('previous', props) as never)
}

export namespace TourPrevious {
  export type State = TourPreviousState
  export type Props = TourPreviousProps
}
