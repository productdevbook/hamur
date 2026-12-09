import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { sliderParts } from './SliderRoot'
import type { SliderRootState } from './context'

/**
 * Contains the slider indicator and represents the entire range of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderTrack(props: SliderTrackProps): JSX.Element {
  return createComponent(sliderParts.Track, props as never)
}

export interface SliderTrackState extends SliderRootState {}

export interface SliderTrackProps
  extends
    PartProps<SliderTrackState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SliderTrack {
  export type State = SliderTrackState
  export type Props = SliderTrackProps
}
