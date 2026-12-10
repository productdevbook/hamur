import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCarouselInstance } from './CarouselRoot'

/** Previous or Next: a button that goes to its target page, focusable when disabled. */
function useControl(slot: 'previous' | 'next', props: CarouselPreviousProps): JSX.Element {
  const own = merge(props, {
    get hasChildren() {
      return 'children' in props
    },
  })
  return usePart(useCarouselInstance(), slot, own as UsePartProps, 'button')
}

export interface CarouselControlState {
  /**
   * Whether the control cannot be used: at the first or the last page without `loop`, with fewer
   * than two pages, or with `disabled`.
   */
  disabled: boolean
}

interface CarouselControlProps<State>
  extends
    PartProps<State>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the control should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

// Previous

export interface CarouselPreviousState extends CarouselControlState {}
export interface CarouselPreviousProps extends CarouselControlProps<CarouselPreviousState> {}

/**
 * Goes to the previous page, or to the start of the current one when a scroll rested past it. It is `aria-disabled`, not `disabled`, on the first page without `loop`, so it keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselPrevious(props: CarouselPreviousProps): JSX.Element {
  return useControl('previous', props)
}

export namespace CarouselPrevious {
  export type State = CarouselPreviousState
  export type Props = CarouselPreviousProps
}

// Next

export interface CarouselNextState extends CarouselControlState {}
export interface CarouselNextProps extends CarouselControlProps<CarouselNextState> {}

/**
 * Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page without `loop`, so it keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselNext(props: CarouselNextProps): JSX.Element {
  return useControl('next', props)
}

export namespace CarouselNext {
  export type State = CarouselNextState
  export type Props = CarouselNextProps
}
