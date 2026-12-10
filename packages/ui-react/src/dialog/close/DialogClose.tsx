'use client'
import type * as React from 'react'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that closes the dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export const DialogClose = popupParts(dialogPrimitive, dialogTags, 'Dialog')
  .Close as unknown as React.ForwardRefExoticComponent<
  Omit<DialogClose.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface DialogCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', DialogCloseState> {}

export interface DialogCloseState {
  /**
   * Whether the button is currently disabled.
   */
  disabled: boolean
}

export namespace DialogClose {
  export type Props = DialogCloseProps
  export type State = DialogCloseState
}
