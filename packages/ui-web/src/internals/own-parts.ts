import { ELEMENT_PREFIX } from './prefix'
import type { PartHooks } from './primitive'

/**
 * A root that adds the parts the five render around its children (a focus trap's guards, a live
 * region): the root's own `<prefix>-<component>-<part>` elements, first and last, each kept when
 * the markup already has it (a server template's), removed with the root's binding.
 */
export const ownParts = (component: string, first: string[], last: string[]): PartHooks => ({
  bind(element) {
    const made: Element[] = []
    const make = (part: string) => {
      const name = `${ELEMENT_PREFIX}-${component}-${part}`
      if (element.querySelector(`:scope > ${name}`)) return []
      made.push(element.ownerDocument.createElement(name))
      return made.slice(-1)
    }
    element.prepend(...first.flatMap(make))
    element.append(...last.flatMap(make))
    return () => {
      for (const part of made) part.remove()
    }
  },
})

/**
 * Callback options `on<Key>Change` that are also `<key>change` events (`detail: { value, details }`,
 * composed), as a controlled key's change is: the property runs first.
 */
export const changeEvents =
  (...names: string[]) =>
  (host: HTMLElement) =>
    Object.fromEntries(
      names.map((name) => [
        name,
        (value: unknown, details: unknown) => {
          ;(host as unknown as Record<string, ((...args: unknown[]) => void) | undefined>)[name]?.(
            value,
            details,
          )
          host.dispatchEvent(
            new CustomEvent(name.slice(2).toLowerCase(), {
              detail: { value, details },
              composed: true,
            }),
          )
        },
      ]),
    )

/** The text of a node outside its `aria-hidden` descendants, read without cloning its parts. */
const textOf = (node: Node): string =>
  node.nodeType === node.TEXT_NODE
    ? (node.textContent ?? '')
    : node.nodeType === node.ELEMENT_NODE &&
        (node as Element).getAttribute('aria-hidden') === 'true'
      ? ''
      : Array.from(node.childNodes, textOf).join('')

/** A trigger named by its text (`text`) from its first evaluation, as the server named it. */
export const namedByText: PartHooks = {
  options: (host) => ({ text: textOf(host) }),
}
