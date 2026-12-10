import { For, merge, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CarouselOrientation, CarouselPage } from '@hamur/ui-core'
import { getCarouselPages } from '@hamur/ui-dom/carousel'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCarouselInstance } from './CarouselRoot'

/**
 * Groups the tabs that pick a page, one per page, as one Tab stop: the arrow keys move focus and,
 * with `activateOnFocus`, select the page.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselTabList(props: CarouselTabListProps): JSX.Element {
  const instance = useCarouselInstance()
  const pages = useSelect(instance, getCarouselPages)
  // A function child that takes a page is the tab of each page, called once per page with a page
  // whose `start` and `end` follow the layout; any other function is the part's own children.
  const own = merge(props, {
    get children() {
      const child = props.children
      if (typeof child !== 'function' || child.length === 0) {
        return child
      }
      const render = child as (page: CarouselTabListPage, index: number) => JSX.Element
      return (
        <For each={pages()} keyed={(page: CarouselPage) => page.index}>
          {(page: Accessor<CarouselPage>) => {
            const index = untrack(page).index
            const live: CarouselTabListPage = {
              index,
              get start() {
                return page().start
              },
              get end() {
                return page().end
              },
            }
            return untrack(() => render(live, index))
          }}
        </For>
      )
    },
  })
  return usePart(instance, 'tabList', own as UsePartProps, 'div')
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

export interface CarouselTabListProps
  extends
    Omit<PartProps<CarouselTabListState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
   * The tabs, or a function that renders the tab of each page. The function is called once per
   * page; `start` and `end` of its page follow the layout.
   */
  children?: JSX.Element | ((page: CarouselTabListPage, index: number) => JSX.Element) | undefined
}

export namespace CarouselTabList {
  export type State = CarouselTabListState
  export type Props = CarouselTabListProps
  export type Page = CarouselTabListPage
}
