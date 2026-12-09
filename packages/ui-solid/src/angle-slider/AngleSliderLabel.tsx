import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { angleSliderPrimitive } from '@hamur/ui-dom/angle-slider'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { AngleSliderRootState } from './context'

/**
 * An accessible label that names the angle slider's input and group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderLabel(props: AngleSliderLabelProps): JSX.Element {
  const instance = useRootInstance(angleSliderPrimitive, 'AngleSlider')
  // The id is derived from the root's: an `id` prop is ignored.
  return usePart(
    instance,
    'label',
    omit(props as Record<string, unknown>, 'id') as UsePartProps,
    'div',
  )
}

export type AngleSliderLabelState = AngleSliderRootState

export interface AngleSliderLabelProps
  extends
    PartProps<AngleSliderLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {}

export namespace AngleSliderLabel {
  export type State = AngleSliderLabelState
  export type Props = AngleSliderLabelProps
}
