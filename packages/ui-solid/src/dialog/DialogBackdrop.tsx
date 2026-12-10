import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DialogRoot'
import type { DialogBackdropState } from './context'

export interface DialogBackdropProps extends PartProps<DialogBackdropState> {
  /** Renders the backdrop of a nested dialog too. */
  forceRender?: boolean | undefined
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogBackdrop(props: DialogBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
