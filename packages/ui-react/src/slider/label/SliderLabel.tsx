'use client'
import { sliderPrimitive } from '@hamur/ui-dom/slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { SliderRoot } from '../root/SliderRoot'

/**
 * An accessible label that is automatically associated with the slider thumbs.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderLabel(componentProps: SliderLabel.Props) {
  const instance = useRootInstance(instanceContext(sliderPrimitive), 'Slider')
  // The id is derived from the root's; a runtime `id` from an untyped consumer is ignored.
  const props: UsePartProps = { ...componentProps }
  delete props.id
  return usePart(instance, 'label', props, 'div')
}

export type SliderLabelState = SliderRoot.State

export interface SliderLabelProps extends Omit<
  BaseUIComponentProps<'div', SliderLabel.State>,
  'id'
> {}

export namespace SliderLabel {
  export type State = SliderLabelState
  export type Props = SliderLabelProps
}
