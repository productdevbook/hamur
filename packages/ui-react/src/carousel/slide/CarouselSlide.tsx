'use client'
import * as React from 'react'
import type { CarouselOrientation } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'

/**
 * A slide: a group named "N of M", or a tab panel when the carousel has a TabList. Its index is
 * its position among the slides.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselSlide(componentProps: CarouselSlide.Props) {
  const partKey = React.useId()
  return usePart(
    useCarouselInstance(),
    'slide',
    { ...componentProps, partKey } as UsePartProps,
    'div',
  )
}

export interface CarouselSlideState {
  /**
   * The slide's index among the slides, 0-based; -1 before it is registered.
   */
  index: number
  /**
   * Whether the slide is the current value.
   */
  active: boolean
  /**
   * Whether part of the slide is in view.
   */
  inView: boolean
  /**
   * The axis the slides scroll on.
   */
  orientation: CarouselOrientation
}

export interface CarouselSlideProps extends BaseUIComponentProps<'div', CarouselSlideState> {}

export namespace CarouselSlide {
  export type State = CarouselSlideState
  export type Props = CarouselSlideProps
}
