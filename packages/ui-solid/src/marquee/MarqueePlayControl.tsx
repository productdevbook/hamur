import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { useMarqueeInstance } from './MarqueeRoot'
import type { MarqueeRootState } from './MarqueeRoot'

/**
 * Starts and stops the motion; named by what pressing it does. Place it before the Viewport.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueePlayControl(props: MarqueePlayControlProps): JSX.Element {
  const instance = useMarqueeInstance()
  return usePart(
    instance,
    'playControl',
    withChildrenText(props, instance, 'playControl') as UsePartProps,
    'button',
  )
}

export interface MarqueePlayControlState extends MarqueeRootState {}

export interface MarqueePlayControlProps
  extends
    PartProps<MarqueePlayControlState>,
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

export namespace MarqueePlayControl {
  export type State = MarqueePlayControlState
  export type Props = MarqueePlayControlProps
}
