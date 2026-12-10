import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts, withTourText } from './TourRoot'

export interface TourSkipState {}

export interface TourSkipProps extends PartProps<TourSkipState> {
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that ends the tour for good, as opposed to closing it for now.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourSkip(props: TourSkipProps): JSX.Element {
  return createComponent(parts.Skip, withTourText('skip', props) as never)
}

export namespace TourSkip {
  export type State = TourSkipState
  export type Props = TourSkipProps
}
