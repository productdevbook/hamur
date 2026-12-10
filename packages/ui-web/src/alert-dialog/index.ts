import {
  AlertDialogHandle,
  alertDialogPrimitive,
  createAlertDialogHandle,
  dialogTags,
} from '@hamur/ui-dom/dialog'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'

/** A dialog that asks for a response and is not dismissed by a press outside: `<hamur-alert-dialog>` and its parts. */
export const AlertDialog: PopupEntry<
  typeof alertDialogPrimitive,
  typeof dialogTags,
  typeof AlertDialogHandle,
  typeof createAlertDialogHandle
> = {
  ...definePopup(alertDialogPrimitive, dialogTags),
  Handle: AlertDialogHandle,
  createHandle: createAlertDialogHandle,
}

export { AlertDialogHandle, createAlertDialogHandle }
