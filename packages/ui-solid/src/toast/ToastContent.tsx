import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { toastPart, useToastScope } from './context'

export interface ToastContentState {
  /** Whether the toast viewport is expanded. */
  expanded: boolean
  /** Whether the toast is behind the frontmost toast in the stack. */
  behind: boolean
}

export interface ToastContentProps extends PartProps<ToastContentState> {
  [attribute: string]: any
}

/**
 * A container for the contents of a toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastContent(props: ToastContentProps): JSX.Element {
  return toastPart(useToastScope(), 'content', props, 'div')
}
