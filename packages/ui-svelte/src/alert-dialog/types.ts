import type { DialogRootProps } from '../dialog/types'

export type {
  DialogRootActions as AlertDialogRootActions,
  DialogTriggerProps as AlertDialogTriggerProps,
  DialogPortalProps as AlertDialogPortalProps,
  DialogPopupProps as AlertDialogPopupProps,
  DialogBackdropProps as AlertDialogBackdropProps,
  DialogViewportProps as AlertDialogViewportProps,
  DialogTitleProps as AlertDialogTitleProps,
  DialogDescriptionProps as AlertDialogDescriptionProps,
  DialogCloseProps as AlertDialogCloseProps,
  DialogChangeEventDetails as AlertDialogChangeEventDetails,
} from '../dialog/types'

/** An alert dialog is always modal and never closes on an outside press. */
export interface AlertDialogRootProps<Payload = unknown> extends Omit<
  DialogRootProps<Payload>,
  'modal' | 'disablePointerDismissal'
> {}
