'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { SliderRootState } from '../root/SliderRoot'
import { sliderParts } from '../root/SliderRoot'

/**
 * Contains the slider indicator and represents the entire range of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export const SliderTrack = sliderParts.Track as unknown as (
  props: SliderTrack.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
) => React.JSX.Element

export interface SliderTrackState extends SliderRootState {}

export interface SliderTrackProps extends BaseUIComponentProps<'div', SliderTrackState> {}

export namespace SliderTrack {
  export type State = SliderTrackState
  export type Props = SliderTrackProps
}
