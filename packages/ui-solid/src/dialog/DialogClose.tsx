import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DialogRoot'

export interface DialogCloseState {
  disabled: boolean
}

export interface DialogCloseProps extends PartProps<DialogCloseState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that closes the dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogClose(props: DialogCloseProps): JSX.Element {
  return createComponent(parts.Close, props as never)
}
