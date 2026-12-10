import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCarouselInstance } from './CarouselRoot'

/**
 * Starts and stops the rotation; named by what pressing it does. Not rendered without `autoplay`
 * on the Root.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselAutoplayControl(props: CarouselAutoplayControlProps): JSX.Element {
  const own = merge(props, {
    get hasChildren() {
      return 'children' in props
    },
  })
  return usePart(useCarouselInstance(), 'autoplayControl', own as UsePartProps, 'button')
}

export interface CarouselAutoplayControlState {
  /**
   * Whether rotation is on.
   */
  playing: boolean
}

export interface CarouselAutoplayControlProps
  extends
    PartProps<CarouselAutoplayControlState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace CarouselAutoplayControl {
  export type State = CarouselAutoplayControlState
  export type Props = CarouselAutoplayControlProps
}
