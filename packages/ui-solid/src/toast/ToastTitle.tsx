import type { JSX } from '@solidjs/web'
import { toastLabel } from './ToastLabelPart'
import type { ToastLabelProps, ToastLabelState } from './ToastLabelPart'

export type ToastTitleState = ToastLabelState
export type ToastTitleProps = ToastLabelProps

/**
 * A title that labels the toast.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastTitle(props: ToastTitleProps): JSX.Element {
  return toastLabel(props, 'title', 'h2')
}
