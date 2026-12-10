'use client'
import type * as React from 'react'
import { angleSliderPrimitive } from '@hamur/ui-dom/angle-slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { AngleSliderRoot } from '../root/AngleSliderRoot'

/**
 * An accessible label that names the angle slider's input and group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderLabel = function AngleSliderLabel(componentProps: AngleSliderLabel.Props) {
  const instance = useRootInstance(instanceContext(angleSliderPrimitive), 'AngleSlider')
  // The id is derived from the root's; a runtime `id` from an untyped consumer is ignored.
  const props: UsePartProps = { ...(componentProps as unknown as UsePartProps) }
  delete props.id
  return usePart(instance, 'label', props, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderLabel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type AngleSliderLabelState = AngleSliderRoot.State

export interface AngleSliderLabelProps extends Omit<
  BaseUIComponentProps<'div', AngleSliderLabel.State>,
  'id'
> {}

export namespace AngleSliderLabel {
  export type State = AngleSliderLabelState
  export type Props = AngleSliderLabelProps
}
