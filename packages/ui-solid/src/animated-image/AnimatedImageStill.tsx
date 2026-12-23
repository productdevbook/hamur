import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { animatedImageParts } from './AnimatedImageRoot'

/**
 * The first frame of the Image, over it while it is stopped. Rendered only when the Image has no
 * `stillSrc`, and hidden from assistive technology. Give it the box, `object-fit` and
 * `object-position` of the Image.
 * Renders a `<canvas>` element.
 */
export function AnimatedImageStill(props: AnimatedImageStillProps): JSX.Element {
  return createComponent(animatedImageParts.Still, props as never)
}

export interface AnimatedImageStillState {
  /**
   * Whether the still is shown.
   */
  visible: boolean
}

export interface AnimatedImageStillProps
  extends
    PartProps<AnimatedImageStillState>,
    Omit<JSX.CanvasHTMLAttributes<HTMLCanvasElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AnimatedImageStill {
  export type State = AnimatedImageStillState
  export type Props = AnimatedImageStillProps
}
