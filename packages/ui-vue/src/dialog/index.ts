import { createDialogHandle, DialogHandle, dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts, popupRootContext } from '../primitive-popup'
import type { PopupRootStore } from '../primitive-popup'

const parts = popupParts(dialogPrimitive, dialogTags, 'Dialog')

export interface DialogChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

/** The root as the components composing Dialog's parts keep it. */
export type DialogStore<Payload = unknown> = PopupRootStore<Payload>

const useRootContext = popupRootContext(dialogPrimitive, 'Dialog')

/** The nearest root's store of the family: a Dialog's, an AlertDialog's, a Drawer's or Floating Panel's. */
export function useDialogRootContext(optional?: false): DialogStore<any>
export function useDialogRootContext(optional: true): DialogStore<any> | undefined
export function useDialogRootContext(optional?: boolean) {
  return useRootContext(optional as true)
}

export const DialogRoot = parts.Root
export const DialogTrigger = parts.Trigger
export const DialogPortal = parts.Portal
export const DialogPopup = parts.Popup
export const DialogBackdrop = parts.Backdrop
export const DialogViewport = parts.Viewport
export const DialogTitle = parts.Title
export const DialogDescription = parts.Description
export const DialogClose = parts.Close

export { DialogHandle, createDialogHandle }
export {
  alertDialogRootProps,
  createDialogRoot,
  dialogRootEmits,
  setupDialogRoot,
  useDialogPortalContext,
} from './compat'

export const Dialog = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Portal: parts.Portal,
  Popup: parts.Popup,
  Backdrop: parts.Backdrop,
  Viewport: parts.Viewport,
  Title: parts.Title,
  Description: parts.Description,
  Close: parts.Close,
  Handle: DialogHandle,
  createHandle: createDialogHandle,
}
