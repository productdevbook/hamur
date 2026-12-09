import type { JSX } from '@solidjs/web'
import { toastLabel } from './ToastLabelPart'
import type { ToastLabelProps, ToastLabelState } from './ToastLabelPart'

export type ToastDescriptionState = ToastLabelState
export type ToastDescriptionProps = ToastLabelProps

/**
 * A description that describes the toast.
 * Can be used as the default message for the toast when no title is provided.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastDescription(props: ToastDescriptionProps): JSX.Element {
  return toastLabel(props, 'description', 'p')
}
