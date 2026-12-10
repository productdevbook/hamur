import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { toastPart, useToastScope } from './context'

export interface ToastCloseState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastCloseProps extends PartProps<ToastCloseState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * Closes the toast when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastClose(props: ToastCloseProps): JSX.Element {
  return toastPart(useToastScope(), 'close', props, 'button')
}
