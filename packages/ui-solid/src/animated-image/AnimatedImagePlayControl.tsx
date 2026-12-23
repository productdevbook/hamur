import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { animatedImagePrimitive } from '@hamur/ui-dom/animated-image'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import type { AnimatedImageRootState } from './AnimatedImageRoot'

/**
 * Stops and plays the image; named by what pressing it does and described by the Image. Place it
 * before the Image.
 * Renders a `<button>` element.
 */
export function AnimatedImagePlayControl(props: AnimatedImagePlayControlProps): JSX.Element {
  const instance = useRootInstance(animatedImagePrimitive, 'AnimatedImage')
  return usePart(
    instance,
    'playControl',
    merge(withChildrenText(props, instance, 'playControl'), {
      key: createUniqueId(),
    }) as UsePartProps,
    'button',
  )
}

export interface AnimatedImagePlayControlState extends AnimatedImageRootState {}

export interface AnimatedImagePlayControlProps
  extends
    PartProps<AnimatedImagePlayControlState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace AnimatedImagePlayControl {
  export type State = AnimatedImagePlayControlState
  export type Props = AnimatedImagePlayControlProps
}
