import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import type { DialogHandle } from '@hamur/ui-dom/dialog'
import { popupParts } from '../internals/primitive-popup'
import type { DialogChangeEventDetails } from './context'

export const parts = popupParts(dialogPrimitive, dialogTags, 'Dialog')

export interface DialogRootActions {
  unmount: () => void
  close: () => void
}

export interface DialogRootProps<Payload = unknown> {
  /** Whether the dialog is open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Whether the dialog is initially open. */
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean, details: DialogChangeEventDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** Whether the dialog is modal. `'trap-focus'` traps focus without locking scroll. */
  modal?: boolean | 'trap-focus' | undefined
  disablePointerDismissal?: boolean | undefined
  /** Receives `{ unmount, close }` to control the dialog imperatively. */
  actionsRef?: { current: DialogRootActions | null } | undefined
  /** Connects the Root to detached triggers created with `Dialog.createHandle()`. */
  handle?: DialogHandle<Payload> | undefined
  /** The id of the trigger that opened the dialog. Controlled. */
  triggerId?: string | null | undefined
  /** The id of the trigger that opens the dialog initially. */
  defaultTriggerId?: string | null | undefined
  /** The content: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the dialog.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogRoot<Payload = unknown>(props: DialogRootProps<Payload>): JSX.Element {
  return createComponent(parts.Root, props as never)
}
