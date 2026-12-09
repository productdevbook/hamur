import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DialogRoot'
import type { DialogPopupState } from './context'

export interface DialogViewportProps extends PartProps<DialogPopupState> {
  [attribute: string]: any
}

/**
 * A positioning container for the dialog popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogViewport(props: DialogViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
