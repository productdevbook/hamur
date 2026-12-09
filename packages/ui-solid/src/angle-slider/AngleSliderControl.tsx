import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { angleSliderParts } from './AngleSliderRoot'
import type { AngleSliderRootState } from './context'

/**
 * The circle that takes presses and drags: the value follows the pointer's angle around its
 * center.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderControl(props: AngleSliderControlProps): JSX.Element {
  return createComponent(angleSliderParts.Control, props as never)
}

export type AngleSliderControlState = AngleSliderRootState

export interface AngleSliderControlProps
  extends
    PartProps<AngleSliderControlState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AngleSliderControl {
  export type State = AngleSliderControlState
  export type Props = AngleSliderControlProps
}
