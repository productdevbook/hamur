import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts, withTourText } from './TourRoot'

export interface TourCloseState {}

export interface TourCloseProps extends PartProps<TourCloseState> {
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that closes the tour.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourClose(props: TourCloseProps): JSX.Element {
  return createComponent(parts.Close, withTourText('close', props) as never)
}

export namespace TourClose {
  export type State = TourCloseState
  export type Props = TourCloseProps
}
