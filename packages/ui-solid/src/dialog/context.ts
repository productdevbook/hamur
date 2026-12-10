import { useContext } from 'solid-js'
import { dialogPrimitive } from '@hamur/ui-dom/dialog'
import type { DialogRuntime } from '@hamur/ui-dom/dialog'
import { instanceContext, useSelect } from '../internals/primitive'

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

export interface DialogRootAdapter {
  use<T>(key: string): () => T
}

/** The enclosing Dialog or AlertDialog root, as the components composing its parts read it (Floating Panel). */
export function useDialogRootContext(): DialogRootAdapter
export function useDialogRootContext(optional: true): DialogRootAdapter | undefined
export function useDialogRootContext(optional?: boolean) {
  const instance = useContext(instanceContext(dialogPrimitive))
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DialogRootContext is missing. Dialog parts must be placed within <Dialog.Root>.',
    )
  }
  const api = () => instance.api as DialogRuntime
  return {
    use: <T>(key: string) =>
      useSelect(instance, (state) =>
        key in state ? state[key] : api().store.select(key),
      ) as () => T,
  }
}
