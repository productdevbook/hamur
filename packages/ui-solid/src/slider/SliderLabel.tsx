import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { sliderPrimitive } from '@hamur/ui-dom/slider'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { SliderRootState } from './context'

/**
 * An accessible label that is automatically associated with the slider thumbs.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderLabel(props: SliderLabelProps): JSX.Element {
  const instance = useRootInstance(sliderPrimitive, 'Slider')
  // The id is derived from the root's: an `id` prop is ignored.
  return usePart(instance, 'label', omit(props, 'id') as UsePartProps, 'div')
}

export type SliderLabelState = SliderRootState

export interface SliderLabelProps
  extends
    PartProps<SliderLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SliderLabel {
  export type State = SliderLabelState
  export type Props = SliderLabelProps
}
