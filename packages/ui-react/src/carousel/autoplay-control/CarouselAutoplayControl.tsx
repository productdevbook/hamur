'use client'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'

/**
 * Starts and stops the rotation; named by what pressing it does. Not rendered without `autoplay`
 * on the Root.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselAutoplayControl(componentProps: CarouselAutoplayControl.Props) {
  return usePart(
    useCarouselInstance(),
    'autoplayControl',
    { ...componentProps, hasChildren: componentProps.children != null } as UsePartProps,
    'button',
  )
}

export interface CarouselAutoplayControlState {
  /**
   * Whether rotation is on.
   */
  playing: boolean
}

export interface CarouselAutoplayControlProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselAutoplayControlState> {}

export namespace CarouselAutoplayControl {
  export type State = CarouselAutoplayControlState
  export type Props = CarouselAutoplayControlProps
}
