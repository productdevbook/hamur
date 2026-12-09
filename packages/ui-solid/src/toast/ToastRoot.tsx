import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { scopedPart } from './context'
import type { ToastObject } from './types'

export type ToastRootToastObject<Data extends object = any> = ToastObject<Data>

type SwipeDirection = 'up' | 'down' | 'left' | 'right'

export interface ToastRootState {
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the toasts in the viewport are expanded. */
  expanded: boolean
  /** Whether the toast was limited because the toast limit was exceeded. */
  limited: boolean
  /** The type of the toast. */
  type: string | undefined
  /** Whether the toast is being swiped. */
  swiping: boolean
  /** The direction the toast is being swiped. */
  swipeDirection: SwipeDirection | undefined
}

export interface ToastRootProps extends PartProps<ToastRootState> {
  /** The toast to render. */
  toast: ToastRootToastObject<any>
  /**
   * Direction(s) in which the toast can be swiped to dismiss.
   * @default ['down', 'right']
   */
  swipeDirection?: SwipeDirection | SwipeDirection[] | undefined
  [attribute: string]: any
}

/**
 * Groups all parts of an individual toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastRoot(props: ToastRootProps): JSX.Element {
  return scopedPart(false, 'toast', props, 'div')
}
