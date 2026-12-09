import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCarouselInstance } from './CarouselRoot'

/**
 * Selects a page and scrolls to it; selected while its page is the current one.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselTab(props: CarouselTabProps): JSX.Element {
  const own = merge(props, {
    get hasChildren() {
      return 'children' in props
    },
  })
  return usePart(useCarouselInstance(), 'tab', own as UsePartProps, 'button')
}

export interface CarouselTabState {
  /**
   * The page of the tab, 0-based.
   */
  index: number
  /**
   * Whether the tab's page is the current one.
   */
  active: boolean
  /**
   * Whether the tab should ignore user interaction.
   */
  disabled: boolean
}

export interface CarouselTabProps
  extends
    PartProps<CarouselTabState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The page the tab selects, 0-based.
   */
  page: number
  /**
   * Whether the tab should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace CarouselTab {
  export type State = CarouselTabState
  export type Props = CarouselTabProps
}
