import { writeShownValue } from '@hamur/ui-dom/primitive/attributes'
import type { PartHooks } from './primitive'

const AFTER = ['input', 'change', 'keydown', 'paste', 'blur']

/**
 * A text control whose `value` is the part's (NumberField's input): the input shows the part's
 * text as soon as it changes, and again after each event the part handled, as React's controlled
 * input, so an edit the part rejects is undone.
 */
export const textControl: PartHooks = {
  bind(element, instance, { evaluate }) {
    const input = element as HTMLInputElement
    const show = () => writeShownValue(input, evaluate().attrs.value)
    // After the part's handling, which runs on the root node: a microtask would run before it, as
    // the browser runs microtasks after each listener of an event it dispatches itself.
    const after = (event: Event) => {
      if (event.bubbles) input.getRootNode().addEventListener(event.type, show, { once: true })
      else queueMicrotask(show)
    }
    for (const type of AFTER) input.addEventListener(type, after)
    const stop = instance.watch((tracker) => writeShownValue(input, evaluate(tracker).attrs.value))
    return () => {
      stop()
      for (const type of AFTER) input.removeEventListener(type, after)
    }
  },
}

/**
 * A text the part shows from its instance (`text` returns `null` for none) while the author wrote
 * no content in it: a Separator's `/`, a Value's "Page 3 of 10".
 */
export const fallbackText = (
  text: (view: { state: never; options: never }, host: HTMLElement) => string | null,
): PartHooks => ({
  bind(element, instance, { host }) {
    const node = element.ownerDocument.createTextNode('')
    const place = () => {
      if ([...element.childNodes].some((child) => child !== node)) node.remove()
      else if (node.parentNode !== element) element.append(node)
    }
    place()
    const observer = new MutationObserver(place)
    observer.observe(element, { childList: true })
    const stop = instance.watch((tracker) => {
      const next = text(instance.view(tracker) as never, host) ?? ''
      if (node.data !== next) node.data = next
    })
    return () => {
      stop()
      observer.disconnect()
      node.remove()
    }
  },
})

/** A fixed text the part shows while the author wrote none (an Ellipsis's `…`). */
export const defaultText = (value: string) => fallbackText(() => value)

/** The role the five's element has by its tag (`nav`, `ol`, `li`), unless the part writes one. */
export const tagRole = (role: string): PartHooks => ({
  attrs: (attrs) => ({ ...attrs, role: attrs.role ?? role }),
})

/**
 * An attribute the author wrote on the control a part wraps that the part writes too (an input's
 * `autocomplete`): the author's stays, as a prop the five spread after the part's.
 */
export function keepAuthored(hooks: PartHooks, name: string): PartHooks {
  const seen = new WeakSet<Element>()
  const authored = new WeakMap<object, string>()
  return {
    ...hooks,
    options(host) {
      const control = host.firstElementChild
      if (control && !seen.has(control)) {
        seen.add(control)
        const value = control.getAttribute(name)
        if (value !== null) authored.set(control, value)
      }
      return hooks.options?.(host) ?? {}
    },
    attrs(attrs, instance, target) {
      const next = hooks.attrs?.(attrs, instance, target) ?? attrs
      const own = authored.get(instance)
      return own === undefined ? next : { ...next, [name]: own }
    },
    bind(element, instance, part) {
      const own = authored.get(element)
      if (own !== undefined) {
        authored.set(instance, own)
        element.setAttribute(name, own)
      }
      return hooks.bind?.(element, instance, part)
    },
  }
}
