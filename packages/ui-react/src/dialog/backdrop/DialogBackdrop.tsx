'use client'
import type * as React from 'react'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export const DialogBackdrop = popupParts(dialogPrimitive, dialogTags, 'Dialog')
  .Backdrop as unknown as React.ForwardRefExoticComponent<
  Omit<DialogBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DialogBackdropProps extends BaseUIComponentProps<'div', DialogBackdropState> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
}

export interface DialogBackdropState {
  /**
   * Whether the dialog is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export namespace DialogBackdrop {
  export type Props = DialogBackdropProps
  export type State = DialogBackdropState
}
