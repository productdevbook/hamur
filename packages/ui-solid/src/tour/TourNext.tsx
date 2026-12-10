import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts, withTourText } from './TourRoot'

export interface TourNextState {
  /** Whether the shown step is the last, where the button finishes the tour. */
  last: boolean
}

export interface TourNextProps extends PartProps<TourNextState> {
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that shows the next step. On the last step it finishes the tour.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourNext(props: TourNextProps): JSX.Element {
  return createComponent(parts.Next, withTourText('next', props) as never)
}

export namespace TourNext {
  export type State = TourNextState
  export type Props = TourNextProps
}
