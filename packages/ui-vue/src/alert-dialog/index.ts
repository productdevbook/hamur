import {
  AlertDialogHandle,
  alertDialogPrimitive,
  createAlertDialogHandle,
  dialogTags,
} from '@hamur/ui-dom/dialog'
import { popupParts } from '../primitive-popup'
import {
  DialogBackdrop,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogViewport,
} from '../dialog'

const parts = popupParts(alertDialogPrimitive, dialogTags, 'Dialog')

export type { DialogChangeEventDetails as AlertDialogChangeEventDetails } from '../dialog'

export const AlertDialogRoot = parts.Root
export const AlertDialogTrigger = parts.Trigger

export { AlertDialogHandle, createAlertDialogHandle }

export const AlertDialog = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Portal: DialogPortal,
  Popup: DialogPopup,
  Backdrop: DialogBackdrop,
  Viewport: DialogViewport,
  Title: DialogTitle,
  Description: DialogDescription,
  Close: DialogClose,
  Handle: AlertDialogHandle,
  createHandle: createAlertDialogHandle,
}

export {
  DialogBackdrop as AlertDialogBackdrop,
  DialogClose as AlertDialogClose,
  DialogDescription as AlertDialogDescription,
  DialogPopup as AlertDialogPopup,
  DialogPortal as AlertDialogPortal,
  DialogTitle as AlertDialogTitle,
  DialogViewport as AlertDialogViewport,
}
