import type { Snippet } from 'svelte'
import type { DialogHandle } from '@hamur/ui-dom/dialog'
import type { PartProps } from '../internals/primitive.svelte'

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

export interface DialogPopupState {
  open: boolean
  nested: boolean
  transitionStatus: 'starting' | 'ending' | undefined
  nestedDialogOpen: boolean
}

export interface DialogBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface DialogTriggerState {
  disabled: boolean
  open: boolean
}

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
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface DialogTriggerProps extends PartProps<DialogTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  id?: string | undefined
  /** Passed to `Dialog.Root` children as `payload` when this trigger opens the dialog. */
  payload?: unknown
  /** Connects a trigger rendered outside `Dialog.Root` to the dialog of the same handle. */
  handle?: DialogHandle<any> | undefined
}

export interface DialogPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the dialog is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface DialogPopupProps extends PartProps<DialogPopupState> {
  /** The element to focus when the dialog opens. */
  initialFocus?: any
  /** The element to focus when the dialog closes. */
  finalFocus?: any
}

export interface DialogBackdropProps extends PartProps<DialogBackdropState> {
  /** Renders the backdrop of a nested dialog too. */
  forceRender?: boolean | undefined
}

export interface DialogViewportProps extends PartProps<DialogPopupState> {}

export interface DialogTitleProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface DialogDescriptionProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface DialogCloseProps extends PartProps<{ disabled: boolean }> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}
