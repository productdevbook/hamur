'use client'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'
import type { CarouselControlProps, CarouselControlState } from '../control/CarouselControl'

/**
 * Goes to the previous page, or to the start of the current one when a scroll rested past it. It is `aria-disabled`, not `disabled`, on the first page without `loop`, so it keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselPrevious(componentProps: CarouselPrevious.Props) {
  return usePart(
    useCarouselInstance(),
    'previous',
    { ...componentProps, hasChildren: componentProps.children != null } as UsePartProps,
    'button',
  )
}

export interface CarouselPreviousState extends CarouselControlState {}

export interface CarouselPreviousProps extends CarouselControlProps {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace CarouselPrevious {
  export type State = CarouselPreviousState
  export type Props = CarouselPreviousProps
}
