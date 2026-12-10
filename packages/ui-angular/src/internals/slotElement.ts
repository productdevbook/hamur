import { DestroyRef, Renderer2, computed, effect, inject, untracked } from '@angular/core'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { bindSlot, evaluation } from './primitive'
import type { Root } from './primitive'
import { markAdded } from './ssr'

const none = computed(() => ({}))

/**
 * A slot the Root renders as an element of its own, its attributes written from the slot's
 * evaluation and bound to the slot while it is present. The caller puts the element in the document.
 */
export function injectSlotElement<T extends HTMLElement = HTMLElement>(
  root: Root,
  slot: string,
  tag: string,
) {
  const element = markAdded(inject(Renderer2).createElement(tag) as T)
  const evaluated = evaluation(root, slot, none)
  const written = new Map<string, string>()
  effect(() => {
    const attrs = evaluated.attrs()
    untracked(() => writeAttributes(element, attrs, written))
  })
  bindSlot(root, slot, () => (evaluated.present() ? element : null), none, undefined, {
    presence: false,
  })
  inject(DestroyRef).onDestroy(() => element.remove())
  return { element, present: evaluated.present }
}
