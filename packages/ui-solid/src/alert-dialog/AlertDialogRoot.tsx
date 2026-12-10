import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { alertDialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts } from '../internals/primitive-popup'
import type { DialogRootActions, DialogRootProps } from '../dialog/DialogRoot'

const parts = popupParts(alertDialogPrimitive, dialogTags, 'Dialog')

export type AlertDialogRootActions = DialogRootActions

/** An alert dialog is always modal and never closes on an outside press: no such props. */
export type AlertDialogRootProps<Payload = unknown> = Omit<
  DialogRootProps<Payload>,
  'modal' | 'disablePointerDismissal'
>

/**
 * Groups all parts of the alert dialog.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Alert Dialog](https://base-ui.com/react/components/alert-dialog)
 */
export function AlertDialogRoot<Payload = unknown>(
  props: AlertDialogRootProps<Payload>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}
