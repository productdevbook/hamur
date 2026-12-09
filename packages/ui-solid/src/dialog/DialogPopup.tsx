import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DialogRoot'
import type { DialogPopupState } from './context'

export interface DialogPopupProps extends PartProps<DialogPopupState> {
  /** The element to focus when the dialog opens. */
  initialFocus?: any
  /** The element to focus when the dialog closes. */
  finalFocus?: any
  [attribute: string]: any
}

/**
 * A container for the dialog contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogPopup(props: DialogPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
