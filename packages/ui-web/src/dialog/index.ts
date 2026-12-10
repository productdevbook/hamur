import { createDialogHandle, DialogHandle, dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'

/** A modal window over the page: `<hamur-dialog>` and its parts. */
export const Dialog: PopupEntry<
  typeof dialogPrimitive,
  typeof dialogTags,
  typeof DialogHandle,
  typeof createDialogHandle
> = {
  ...definePopup(dialogPrimitive, dialogTags),
  Handle: DialogHandle,
  createHandle: createDialogHandle,
}

export { DialogHandle, createDialogHandle }
