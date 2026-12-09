'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { SliderRootState } from '../root/SliderRoot'
import { sliderParts } from '../root/SliderRoot'

/**
 * The clickable, interactive part of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export const SliderControl = sliderParts.Control as unknown as (
  props: SliderControl.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
) => React.JSX.Element

export interface SliderControlState extends SliderRootState {}

export interface SliderControlProps extends BaseUIComponentProps<'div', SliderControlState> {}

export namespace SliderControl {
  export type State = SliderControlState
  export type Props = SliderControlProps
}
