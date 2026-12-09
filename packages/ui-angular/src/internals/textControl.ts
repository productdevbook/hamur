import { ElementRef, Renderer2, effect, inject, untracked } from '@angular/core'
import { retype, writeShownValue } from '@hamur/ui-dom/primitive/attributes'
import { derived } from './primitive'
import type { PartHooks, Root } from './primitive'

type Evaluated = { evaluate(props: object, tracker?: never): { attrs: { value?: string } } }

/**
 * What a text control of a primitive needs besides its host bindings: its `value` property follows
 * the text the primitive shows (as soon as it changes and after each event the part handled, React's
 * controlled input), `focus` and `blur` are the bubbling `focusin` and `focusout` with a
 * `preventDefault()` on them counting as prevented (React's synthetic event), and `change` is left
 * to `input`, which reports every edit. `part` is the control's handle for the props it renders with.
 */
export function injectTextControl(
  root: Root,
  part: (instance: { part(slot: never, props: object): unknown }) => Evaluated,
  props: () => object = () => ({}),
  /** Renders now, after each event the part handled (React's `flushSync`): a focus move the next key needs. */
  flush?: () => void,
): PartHooks {
  const element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement
  const renderer = inject(Renderer2)
  const shown = derived(
    root,
    (instance, tracker) => part(instance as never).evaluate(props(), tracker as never).attrs.value,
  )
  effect(() => {
    const text = shown().value
    untracked(() => writeShownValue(element, text))
  })
  // Before the template's listeners: a `preventDefault()` on a focus or blur is remembered.
  const prevented = new WeakSet<Event>()
  for (const type of ['focusin', 'focusout']) {
    renderer.listen(element, type, (event: Event) => {
      const original = event.preventDefault.bind(event)
      event.preventDefault = () => (prevented.add(event), original())
    })
  }
  return {
    listen(target, type, listener) {
      if (type === 'change') return () => {}
      const host = type === 'focus' ? 'focusin' : type === 'blur' ? 'focusout' : type
      return renderer.listen(target, host, (event: Event) =>
        listener(host === type ? event : retype(event, type, prevented)),
      )
    },
    bound(instance) {
      const write = () =>
        writeShownValue(element, part(instance as never).evaluate(untracked(props)).attrs.value)
      const stops = ['input', 'change', 'blur', 'focusout', 'keydown', 'paste'].map((type) =>
        renderer.listen(element, type, () => (write(), flush?.(), queueMicrotask(write))),
      )
      return () => stops.forEach((stop) => stop())
    },
  }
}
