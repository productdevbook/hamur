import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DialogRoot'

export interface DialogLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A title that labels the dialog.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogTitle(props: DialogLabelProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}

/**
 * A paragraph with additional information about the dialog.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogDescription(props: DialogLabelProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}

export type DialogTitleProps = DialogLabelProps
export type DialogDescriptionProps = DialogLabelProps
