'use client'
import * as React from 'react'
import type { CarouselOrientation } from '@hamur/ui-core'
import { getCarouselPages } from '@hamur/ui-dom/carousel'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'

/**
 * Groups the tabs that pick a page, one per page, as one Tab stop: the arrow keys move focus and,
 * with `activateOnFocus`, select the page.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselTabList(componentProps: CarouselTabList.Props) {
  const instance = useCarouselInstance()
  const pages = useSelect(instance, getCarouselPages)
  const { children } = componentProps
  return usePart(
    instance,
    'tabList',
    {
      ...componentProps,
      children:
        typeof children === 'function'
          ? pages.map((page) => (
              <React.Fragment key={page.index}>
                {children({ index: page.index, start: page.start, end: page.end }, page.index)}
              </React.Fragment>
            ))
          : children,
    } as UsePartProps,
    'div',
  )
}

export interface CarouselTabListPage {
  /** The page, 0-based. */
  index: number
  /** The first slide of the page. */
  start: number
  /** The last slide of the page. */
  end: number
}

export interface CarouselTabListState {
  /**
   * The axis the slides scroll on.
   */
  orientation: CarouselOrientation
}

export interface CarouselTabListProps extends Omit<
  BaseUIComponentProps<'div', CarouselTabListState>,
  'children'
> {
  /**
   * Whether moving focus with the arrow keys also selects the page.
   * Otherwise, a page is selected with <kbd>Enter</kbd> or <kbd>Space</kbd>.
   * @default true
   */
  activateOnFocus?: boolean | undefined
  /**
   * Whether the arrow keys move focus from the last tab to the first and back.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * The tabs, or a function that renders the tab of each page.
   */
  children?:
    | React.ReactNode
    | ((page: CarouselTabList.Page, index: number) => React.ReactNode)
    | undefined
}

export namespace CarouselTabList {
  export type State = CarouselTabListState
  export type Props = CarouselTabListProps
  export type Page = CarouselTabListPage
}
