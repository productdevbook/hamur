'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { animatedImageParts } from '../root/AnimatedImageRoot'

/**
 * The first frame of the Image, over it while it is stopped. Rendered only when the Image has no
 * `stillSrc`, and hidden from assistive technology. Give it the box, `object-fit` and
 * `object-position` of the Image.
 * Renders a `<canvas>` element.
 */
export const AnimatedImageStill =
  animatedImageParts.Still as unknown as React.ForwardRefExoticComponent<
    Omit<AnimatedImageStill.Props, 'ref'> & React.RefAttributes<HTMLCanvasElement>
  >

export interface AnimatedImageStillState {
  /**
   * Whether the still is shown.
   */
  visible: boolean
}

export interface AnimatedImageStillProps extends BaseUIComponentProps<
  'canvas',
  AnimatedImageStillState
> {}

export namespace AnimatedImageStill {
  export type State = AnimatedImageStillState
  export type Props = AnimatedImageStillProps
}
