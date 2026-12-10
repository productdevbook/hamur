'use client'
import type * as React from 'react'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A paragraph with additional information about the dialog.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export const DialogDescription = popupParts(dialogPrimitive, dialogTags, 'Dialog')
  .Description as unknown as React.ForwardRefExoticComponent<
  Omit<DialogDescription.Props, 'ref'> & React.RefAttributes<HTMLParagraphElement>
>

export interface DialogDescriptionProps extends BaseUIComponentProps<'p', DialogDescriptionState> {}

export interface DialogDescriptionState {}

export namespace DialogDescription {
  export type Props = DialogDescriptionProps
  export type State = DialogDescriptionState
}
