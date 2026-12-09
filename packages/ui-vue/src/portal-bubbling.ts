import { inject, onBeforeUnmount, onMounted, provide, watch } from 'vue'
import type { InjectionKey, Ref } from 'vue'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'

interface PopupBubbling {
  call(key: string, event: Event): void
}

const PopupBubblingKey: InjectionKey<PopupBubbling> = Symbol('PopupBubbling')

/**
 * React delivers an event from portaled content to the popups above it in the component tree, so
 * their dismiss logic sees that the press was inside. The DOM does not, and Vue events follow the
 * DOM. A popup provides its capture handlers here (call it during the popup's setup), and a
 * portal below it forwards the presses in its node to them (`usePortalBubbling`).
 */
export function usePopupBubbling(getOwnProps: () => Record<string, any> | undefined) {
  const parent = inject(PopupBubblingKey, undefined)
  provide(PopupBubblingKey, {
    call(key, event) {
      getOwnProps()?.[key]?.(event)
      parent?.call(key, event)
    },
  })
}

/** Forwards the presses inside a portal node to the popups above the portal. */
export function usePortalBubbling(portalNode: Ref<HTMLElement | null>) {
  const bubbling = inject(PopupBubblingKey, undefined)
  if (!bubbling) {
    return
  }
  let disconnect: (() => void) | undefined
  const connect = () => {
    disconnect?.()
    disconnect = undefined
    const node = portalNode.value
    if (!node) {
      return
    }
    const removers = DISMISS_CAPTURE_KEYS.map((key) => {
      const type = DISMISS_CAPTURE_EVENT_TYPES[key]
      const listener = (event: Event) => bubbling.call(key, event)
      node.addEventListener(type, listener, true)
      return () => node.removeEventListener(type, listener, true)
    })
    disconnect = () => removers.forEach((remove) => remove())
  }
  onMounted(connect)
  watch(portalNode, connect, { flush: 'post' })
  onBeforeUnmount(() => disconnect?.())
}

/** The portal around a part, as `useComboboxPortalContext` returns it. */
export interface PortalContext {
  readonly portalNode: HTMLElement | null
  beforeInsideRef: { current: HTMLElement | null }
  afterInsideRef: { current: HTMLElement | null }
  beforeOutsideRef: { current: HTMLElement | null }
  afterOutsideRef: { current: HTMLElement | null }
  setFocusManagerState(state: FocusManagerState): void
}

type FocusManagerState = null | {
  modal: boolean
  open: boolean
  closeOnFocusOut: boolean
  domReference: Element | null
  onOpenChange(open: boolean, details: unknown): void
}

export const PortalKey: InjectionKey<PortalContext> = Symbol('Portal')
