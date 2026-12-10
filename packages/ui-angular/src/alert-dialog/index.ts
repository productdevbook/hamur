import {
  DialogBackdrop,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogViewport,
} from '../dialog/parts'
import { AlertDialogRoot } from './parts'

export { AlertDialogRoot } from './parts'
export {
  DialogBackdrop as AlertDialogBackdrop,
  DialogClose as AlertDialogClose,
  DialogDescription as AlertDialogDescription,
  DialogPopup as AlertDialogPopup,
  DialogPortal as AlertDialogPortal,
  DialogTitle as AlertDialogTitle,
  DialogTrigger as AlertDialogTrigger,
  DialogViewport as AlertDialogViewport,
} from '../dialog/parts'
export { AlertDialogHandle, createAlertDialogHandle } from '@hamur/ui-dom/dialog'
export type {
  DialogBackdropState as AlertDialogBackdropState,
  DialogPopupState as AlertDialogPopupState,
  DialogTriggerState as AlertDialogTriggerState,
} from '../dialog/parts'
export type {
  AlertDialogChangeEventDetails,
  AlertDialogOpenChangeEvent,
  AlertDialogRootActions,
  AlertDialogStore,
} from './types'

/** Every AlertDialog part, for a component's `imports`. */
export const AlertDialog = [
  AlertDialogRoot,
  DialogTrigger,
  DialogPortal,
  DialogBackdrop,
  DialogViewport,
  DialogPopup,
  DialogTitle,
  DialogDescription,
  DialogClose,
] as const
