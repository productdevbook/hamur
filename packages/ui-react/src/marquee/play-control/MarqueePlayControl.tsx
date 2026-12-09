'use client'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { getChildrenText } from '../../utils/childrenText'
import { useMarqueeInstance } from '../root/MarqueeRoot'
import type { MarqueeRootState } from '../root/MarqueeRoot'

/**
 * Starts and stops the motion; named by what pressing it does. Place it before the Viewport.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueePlayControl(componentProps: MarqueePlayControl.Props) {
  const text = getChildrenText(componentProps.children)
  return usePart(
    useMarqueeInstance(),
    'playControl',
    { ...componentProps, text } as UsePartProps,
    'button',
  )
}

export interface MarqueePlayControlState extends MarqueeRootState {}

export interface MarqueePlayControlProps
  extends NativeButtonProps, BaseUIComponentProps<'button', MarqueePlayControlState> {}

export namespace MarqueePlayControl {
  export type State = MarqueePlayControlState
  export type Props = MarqueePlayControlProps
}
