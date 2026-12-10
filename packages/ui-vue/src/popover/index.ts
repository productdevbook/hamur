import {
  createPopoverHandle,
  PopoverHandle,
  popoverPrimitive,
  popoverTags,
} from '@hamur/ui-dom/popover'
import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'
import { injectInstance, useSelect } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { Ref } from 'vue'

const parts = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')

export interface PopoverChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

/** The root as the components composing Popover's parts keep it (Date Picker, Cascader, ...). */
export interface PopoverStore<Payload = unknown> {
  use(key: 'open'): Ref<boolean>
  select(key: 'payload'): Payload | undefined
  select(key: string): any
  setOpen(open: boolean, details: any): void
  readonly context: PopoverRuntime['store']['context']
}

const openOf = (state: { open: boolean }) => state.open
const adapters = new WeakMap<object, PopoverStore<any>>()

export function usePopoverRootContext(optional?: false): PopoverStore<any>
export function usePopoverRootContext(optional: true): PopoverStore<any> | undefined
export function usePopoverRootContext(optional?: boolean) {
  const instance = injectInstance(popoverPrimitive)
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: PopoverRootContext is missing. Popover parts must be placed within <Popover.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    const api = () => instance.api as PopoverRuntime
    adapter = {
      use: () => useSelect(instance, openOf),
      select: (key: string) => api().store.select(key),
      setOpen: (open, details) => api().setOpen(open, details),
      get context() {
        return api().store.context
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}

export const PopoverRoot = parts.Root
export const PopoverTrigger = parts.Trigger
export const PopoverPortal = parts.Portal
export const PopoverPositioner = parts.Positioner
export const PopoverPopup = parts.Popup
export const PopoverArrow = parts.Arrow
export const PopoverBackdrop = parts.Backdrop
export const PopoverViewport = parts.Viewport
export const PopoverTitle = parts.Title
export const PopoverDescription = parts.Description
export const PopoverClose = parts.Close

export { PopoverHandle, createPopoverHandle }

export const Popover = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  Backdrop: parts.Backdrop,
  Viewport: parts.Viewport,
  Title: parts.Title,
  Description: parts.Description,
  Close: parts.Close,
  Handle: PopoverHandle,
  createHandle: createPopoverHandle,
}
