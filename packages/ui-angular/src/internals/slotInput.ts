import {
  DestroyRef,
  ElementRef,
  Renderer2,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { bindSlot, evaluation } from './primitive'
import type { Root } from './primitive'
import { markAdded } from './ssr'

const inputs = new WeakMap<Element, HTMLInputElement>()
const none = computed(() => ({}))

/** A slot the primitive renders as an `<input>` of its own, next to the root's element (`appendSlotInput`, `insertSlotInputAfter`). */
export function injectSlotInput(
  root: Root,
  slot: string,
  extra: () => Record<string, string | undefined> = () => ({}),
) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const element = markAdded(inject(Renderer2).createElement('input') as HTMLInputElement)
  const attrs = evaluation(root, slot, none).attrs
  const written = new Map<string, string>()
  effect(() => {
    const next = { ...attrs(), ...extra() }
    untracked(() => writeAttributes(element, next, written))
  })
  bindSlot(root, slot, () => element, none, undefined, { presence: false })
  inject(DestroyRef).onDestroy(() => element.remove())
  inputs.set(host, element)
  return element
}

export const appendSlotInput = (host: HTMLElement) => host.appendChild(inputs.get(host)!)

export const insertSlotInputAfter = (host: HTMLElement) => {
  const input = inputs.get(host)
  if (input) host.parentNode?.insertBefore(input, host.nextSibling)
}
