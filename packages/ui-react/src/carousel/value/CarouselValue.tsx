'use client'
import type * as React from 'react'
import { getCarouselValueText } from '@hamur/ui-core'
import { getCarouselStateModel } from '@hamur/ui-dom/carousel'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'

/**
 * The current page as text, "2 of 5". Plain text, not a live region: the Viewport is.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselValue(componentProps: CarouselValue.Props) {
  const instance = useCarouselInstance()
  const { children } = componentProps
  const model = useSelect(instance, getCarouselStateModel)
  const content =
    typeof children === 'function'
      ? children({ value: model.value, page: model.page, pageCount: model.pageCount })
      : (children ?? getCarouselValueText(model.labels, model.page, model.pageCount))
  return usePart(
    instance,
    'value',
    { ...componentProps, children: content } as UsePartProps,
    'span',
  )
}

export interface CarouselValueState {
  /** The current slide, 0-based. */
  value: number
  /** The current page, 0-based. */
  page: number
  /** The number of pages. */
  pageCount: number
}

export interface CarouselValueProps extends Omit<
  BaseUIComponentProps<'span', CarouselValueState>,
  'children'
> {
  /**
   * The text, or a function of the current slide, the current page and the page count.
   */
  children?: React.ReactNode | ((state: CarouselValue.State) => React.ReactNode) | undefined
}

export namespace CarouselValue {
  export type State = CarouselValueState
  export type Props = CarouselValueProps
}
