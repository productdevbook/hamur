'use client'
import type * as React from 'react'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import type { DialogHandle } from '@hamur/ui-dom/dialog'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that opens the dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export const DialogTrigger = popupParts(dialogPrimitive, dialogTags, 'Dialog')
  .Trigger as unknown as DialogTrigger

export interface DialogTrigger {
  <Payload>(
    componentProps: DialogTriggerProps<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface DialogTriggerProps<Payload = unknown>
  extends NativeButtonProps, BaseUIComponentProps<'button', DialogTriggerState> {
  /**
   * A handle to associate the trigger with a dialog.
   * Can be created with the Dialog.createHandle() method.
   */
  handle?: DialogHandle<Payload> | undefined
  /**
   * A payload to pass to the dialog when it is opened.
   */
  payload?: Payload | undefined
  /**
   * ID of the trigger. In addition to being forwarded to the rendered element,
   * it is also used to specify the active trigger for the dialog in controlled mode (with the DialogRoot `triggerId` prop).
   */
  id?: string | undefined
}

export interface DialogTriggerState {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
  /**
   * Whether the dialog is currently open and was opened by this trigger.
   */
  open: boolean
}

export namespace DialogTrigger {
  export type Props<Payload = unknown> = DialogTriggerProps<Payload>
  export type State = DialogTriggerState
}
