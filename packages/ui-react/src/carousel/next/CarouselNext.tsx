'use client'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'
import type { CarouselControlProps, CarouselControlState } from '../control/CarouselControl'

/**
 * Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page without `loop`, so it keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselNext(componentProps: CarouselNext.Props) {
  return usePart(
    useCarouselInstance(),
    'next',
    { ...componentProps, hasChildren: componentProps.children != null } as UsePartProps,
    'button',
  )
}

export interface CarouselNextState extends CarouselControlState {}

export interface CarouselNextProps extends CarouselControlProps {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace CarouselNext {
  export type State = CarouselNextState
  export type Props = CarouselNextProps
}
