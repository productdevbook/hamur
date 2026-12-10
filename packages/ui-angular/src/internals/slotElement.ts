import { DestroyRef, Renderer2, computed, effect, inject, untracked } from '@angular/core'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { bindSlot, evaluation } from './primitive'
import type { Root } from './primitive'
import { injectSsrState, markAdded } from './ssr'

const none = computed(() => ({}))

/**
 * A slot the Root renders as an element of its own, its attributes written from the slot's
 * evaluation and bound to the slot while it is present. The caller puts the element in the document.
 * With `adoptFrom` (the node the caller puts it in) the hydrating client keeps the element the server
 * rendered there instead of creating its own.
 */
export function injectSlotElement<T extends HTMLElement = HTMLElement>(
  root: Root,
  slot: string,
  tag: string,
  adoptFrom?: Node | null,
) {
  const suffix = `-${slot.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
  const taken =
    adoptFrom === undefined
      ? null
      : injectSsrState().adopt<T>(adoptFrom, tag, (element) =>
          (element.getAttribute('data-slot') ?? '').endsWith(suffix),
        )
  const element = markAdded(taken ?? (inject(Renderer2).createElement(tag) as T))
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
