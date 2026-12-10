import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts, withTourText } from './TourRoot'

export interface TourProgressState {
  /** The shown step's index. */
  index: number
  /** The number of steps. */
  count: number
  /** Whether the shown step is the first. */
  first: boolean
  /** Whether the shown step is the last. */
  last: boolean
}

export interface TourProgressProps extends PartProps<TourProgressState> {
  [attribute: string]: any
}

/**
 * The shown step's position, "2 of 5" by default.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourProgress(props: TourProgressProps): JSX.Element {
  return createComponent(parts.Progress, withTourText('progress', props) as never)
}

export namespace TourProgress {
  export type State = TourProgressState
  export type Props = TourProgressProps
}
