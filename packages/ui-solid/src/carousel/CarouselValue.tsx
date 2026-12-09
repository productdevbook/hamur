import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getCarouselValueText } from '@hamur/ui-core'
import { getCarouselStateModel } from '@hamur/ui-dom/carousel'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCarouselInstance } from './CarouselRoot'

/**
 * The current page as text, "2 of 5". Plain text, not a live region: the Viewport is.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselValue(props: CarouselValueProps): JSX.Element {
  const instance = useCarouselInstance()
  const model = useSelect(instance, getCarouselStateModel)
  const own = merge(props, {
    get children() {
      const child = props.children
      if (typeof child !== 'function' && child !== undefined) {
        return child
      }
      const current = model()
      return typeof child === 'function'
        ? (child as (state: CarouselValueState) => JSX.Element)({
            value: current.value,
            page: current.page,
            pageCount: current.pageCount,
          })
        : getCarouselValueText(current.labels, current.page, current.pageCount)
    },
  })
  return usePart(instance, 'value', own as UsePartProps, 'span')
}

export interface CarouselValueState {
  /** The current slide, 0-based. */
  value: number
  /** The current page, 0-based. */
  page: number
  /** The number of pages. */
  pageCount: number
}

export interface CarouselValueProps
  extends
    PartProps<CarouselValueState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CarouselValue {
  export type State = CarouselValueState
  export type Props = CarouselValueProps
}
