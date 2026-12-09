import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'

export interface TourTitleState {}
export interface TourDescriptionState {}

export interface TourTitleProps extends PartProps<TourTitleState> {
  id?: string | undefined
  [attribute: string]: any
}

export interface TourDescriptionProps extends PartProps<TourDescriptionState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A heading that names the tour's popup.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourTitle(props: TourTitleProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}

/**
 * A paragraph that describes the tour's popup and the step's target.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourDescription(props: TourDescriptionProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}

export namespace TourTitle {
  export type State = TourTitleState
  export type Props = TourTitleProps
}

export namespace TourDescription {
  export type State = TourDescriptionState
  export type Props = TourDescriptionProps
}
