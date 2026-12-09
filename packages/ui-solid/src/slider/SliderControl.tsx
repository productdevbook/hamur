import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { sliderParts } from './SliderRoot'
import type { SliderRootState } from './context'

/**
 * The clickable, interactive part of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderControl(props: SliderControlProps): JSX.Element {
  return createComponent(sliderParts.Control, props as never)
}

export interface SliderControlState extends SliderRootState {}

export interface SliderControlProps
  extends
    PartProps<SliderControlState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SliderControl {
  export type State = SliderControlState
  export type Props = SliderControlProps
}
