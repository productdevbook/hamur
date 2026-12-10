import { DestroyRef, Renderer2, inject, signal } from '@angular/core'
import { bindSlot, instanceOf } from '../internals/primitive'
import type { Root } from '../internals/primitive'
import { markAdded } from '../internals/ssr'

/**
 * An element a directive adds to its host for one of the primitive's slots (a live region): made
 * with the slot's attributes, so the server renders it, and bound to the slot in the browser.
 */
export function injectAddedPart(root: Root, slot: string) {
  const element = markAdded(inject(Renderer2).createElement('div') as HTMLElement)
  const { attrs } = instanceOf(root)
    .part(slot as never, {})
    .evaluate({})
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== undefined) element.setAttribute(name, value)
  }
  bindSlot(root, slot, () => element, signal({}))
  inject(DestroyRef).onDestroy(() => element.remove())
  return element
}
