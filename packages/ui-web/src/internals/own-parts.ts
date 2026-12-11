import { ELEMENT_PREFIX } from './prefix'
import { wrote } from './primitive'
import type { PartHooks } from './primitive'

type Props = Record<string, unknown>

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

/**
 * The root's `value` attribute as the `key` option, which no attribute holds (a date, a text, a
 * number): the attribute's text, or `parse` of it, unless a `value` property was written:
 * `<hamur-calendar value="2026-11-12">`. A `defaultValue` is read once: it must not change after
 * the root started.
 */
export const valueAttribute = (
  key: 'value' | 'defaultValue',
  parse: (text: string) => unknown = (text) => text,
) => {
  const started = new WeakMap<HTMLElement, Props>()
  const read = (host: HTMLElement): Props => {
    const attribute = host.getAttribute('value')
    return attribute !== null && (host as unknown as Props).value == null
      ? { [key]: parse(attribute) }
      : {}
  }
  return (host: HTMLElement): Props => {
    if (key === 'value') return read(host)
    if (!started.has(host)) started.set(host, read(host))
    return started.get(host)!
  }
}

/** The attribute `name` as the option of that name, which no attribute holds, unless a property was written. */
export const textAttribute =
  (name: string) =>
  (host: HTMLElement): Props => {
    const attribute = host.getAttribute(name)
    return attribute !== null && (host as unknown as Props)[name] == null
      ? { [name]: attribute }
      : {}
  }

/**
 * The attribute of an option no attribute holds (a value of any type, a size), as an html author
 * writes it (`<hamur-radio value="pro">`, `default-size="35"`): the `option`, `parse`d from its
 * text, unless a property set `key`.
 */
export const attributeOption =
  (key: string, option = key, parse: (text: string) => unknown = (text) => text) =>
  (host: HTMLElement): Props => {
    const text = host.getAttribute(key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`))
    return text !== null && !wrote(host, key) ? { [option]: parse(text) } : {}
  }
