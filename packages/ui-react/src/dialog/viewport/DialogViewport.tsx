'use client'
import type * as React from 'react'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

/**
 * A positioning container for the dialog popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export const DialogViewport = popupParts(dialogPrimitive, dialogTags, 'Dialog')
  .Viewport as unknown as React.ForwardRefExoticComponent<
  Omit<DialogViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DialogViewportState {
  /**
   * Whether the dialog is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the dialog is nested within another dialog.
   */
  nested: boolean
  /**
   * Whether the dialog has nested dialogs open.
   */
  nestedDialogOpen: boolean
}

export interface DialogViewportProps extends BaseUIComponentProps<'div', DialogViewportState> {}

export namespace DialogViewport {
  export type State = DialogViewportState
  export type Props = DialogViewportProps
}
