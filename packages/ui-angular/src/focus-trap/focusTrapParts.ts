import { ElementRef, booleanAttribute, effect, inject, untracked } from '@angular/core'
import { focusTrapPrimitive } from '@hamur/ui-dom/focus-trap'
import type { FocusTrapApi } from '@hamur/ui-dom/focus-trap'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import type { FocusTrapFocusOption } from './types'

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

export const toModal = (value: unknown) => (value === undefined ? true : booleanAttribute(value))

/** The trap's controller: the activation, the keys, the guards and the marks. */
export function injectFocusTrapController() {
  const root = injectRoot(focusTrapPrimitive)
  return () => (instanceOf(root).api as unknown as FocusTrapApi).controller
}

/**
 * The guards are the Root's first and last children while it is active. The effect runs after the
 * view's creation pass, so a hydrating client has claimed the template's nodes by then.
 */
export function injectFocusTrap(owner: {
  initialFocus(): FocusTrapFocusOption | undefined
  finalFocus(): FocusTrapFocusOption | undefined
}): PartHooks {
  const root = injectRoot(focusTrapPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const before = injectSlotElement(root, 'beforeGuard', 'span')
  const after = injectSlotElement(root, 'afterGuard', 'span')
  effect(() => {
    const present = before.present()
    untracked(() => {
      if (!present) {
        before.element.remove()
        after.element.remove()
        return
      }
      if (host.firstChild !== before.element) host.insertBefore(before.element, host.firstChild)
      if (host.lastChild !== after.element) host.appendChild(after.element)
    })
  })
  return {
    options: () => ({
      initialFocus: owner.initialFocus() ?? true,
      finalFocus: owner.finalFocus() ?? true,
    }),
  }
}
