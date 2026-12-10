import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { toastPart, usePositionerScope } from './context'

export interface ToastArrowState {
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the arrow cannot be centered on the anchor. */
  uncentered: boolean
}

export interface ToastArrowProps extends PartProps<ToastArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the toast anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastArrow(props: ToastArrowProps): JSX.Element {
  return toastPart(usePositionerScope(), 'arrow', props, 'div')
}
