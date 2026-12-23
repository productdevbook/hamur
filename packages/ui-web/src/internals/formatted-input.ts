/**
 * What MaskedInput and CurrencyInput share on web: the root is form-associated, its hidden input
 * a detached one whose value and validity reach the form through `ElementInternals`; the Input
 * starts with the controller's first text and warns of the root's props written on it; a part
 * whose default content the five render (a Guide's spans, a Symbol's text) renders it while the
 * author wrote none.
 */
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { FormControl } from './form'
import { listForm } from './list-form'
import { authoredAttributes, hasChildren, writtenOf } from './primitive'
import type { PartHooks } from './primitive'

type ControlRest =
  ConstructorParameters<typeof FormControl> extends [unknown, unknown, ...infer R] ? R : never

const ListForm = listForm({ slots: ['input'], main: 'input' })

/** The Field's control is the Input's `<input>`: the `id` a `<label for>` points at is the author's. */
export class formattedForm extends ListForm {
  constructor(element: HTMLElement, _target: () => HTMLElement, ...rest: ControlRest) {
    super(
      element,
      () => element.querySelector<HTMLElement>(`${element.localName}-control > input`) ?? element,
      ...rest,
    )
  }
}

/**
 * The root flushes the controller after the edit that changed the value returns, as the five's
 * effects do after their render: the controller then knows the change for its own, and keeps its
 * undo history.
 */
export const formattedRoot: PartHooks = { lateCommit: true }

/** Per Input, the `type` the author wrote on it, and the root's props, which the part removes. */
const types = new WeakMap<Element, string>()
const authored = new WeakMap<HTMLElement, Record<string, unknown>>()

/** The keyboard hints the author wrote on the `<input>`, which win over the mask's. */
const HINTS = ['inputmode', 'autocapitalize', 'autocorrect', 'spellcheck']
const authoredHints = new WeakMap<HTMLElement, Record<string, string>>()

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/**
 * The Input: the first text the controller formats, written before it binds, and `warn` of the
 * root's props (`rootOnly`) the author wrote on it, which it removes, and of its `type`.
 */
export const formattedControl = (
  rootOnly: readonly string[],
  warn: (props: Record<string, unknown>) => void,
): PartHooks => ({
  // The author's `type` is the part's to check and write: a MaskedInput's slot prop, else dropped.
  options(host) {
    const control = host.firstElementChild
    if (!control) return {}
    const type = control.getAttribute('type')
    // `text` is what the part writes, so a server template's markup has it too.
    if (type !== null && type !== 'text' && writtenOf(control)?.get('type') !== type) {
      types.set(control, type)
      control.removeAttribute('type')
      authoredAttributes(control).delete('type')
    }
    return types.has(control) ? { type: types.get(control) } : {}
  },
  bind(element, _, { host }) {
    const misplaced = authored.get(element)
    if (misplaced)
      warn({ ...misplaced, type: types.get(element) ?? (host as { type?: string }).type })
  },
  // Before the part writes its attributes, and before the controller registers the input, which
  // takes any other text for an autofill.
  attrs(attrs, instance, target) {
    if (!authored.has(target)) {
      const text = (instance.api as unknown as { model(): { text: string } }).model().text
      const input = target as HTMLInputElement
      // Typed or filled in before the upgrade: the controller takes it when it registers the input.
      const live = input.value !== input.defaultValue
      const misplaced: Record<string, unknown> = {}
      for (const name of rootOnly) {
        const attribute = [kebab(name), name.toLowerCase()].find((key) => target.hasAttribute(key))
        if (!attribute) continue
        // What the part renders itself, as a server template does, is not the author's.
        const own = attribute === 'value' ? text : attrs[attribute]
        if (own !== undefined && String(own) === target.getAttribute(attribute)) continue
        misplaced[name] = target.getAttribute(attribute)
        // The Root's: a `name` here would submit the text besides the Root's value.
        target.removeAttribute(attribute)
      }
      authored.set(target, misplaced)
      const hints: Record<string, string> = {}
      for (const name of HINTS) {
        const value = target.getAttribute(name)
        if (value !== null) hints[name] = value
      }
      authoredHints.set(target, hints)
      if (!live) input.value = text
    }
    return { ...attrs, ...authoredHints.get(target) }
  },
})

/**
 * A part showing `content` (its default children) while the author wrote none, or while its
 * children are the ones `content` writes (`held`), as a server template renders them.
 */
export const defaultContent = (
  content: (instance: AnyInstance, element: HTMLElement) => () => void,
  held?: string,
): PartHooks => ({
  bind: (element, instance) =>
    hasChildren(element) && !(held && element.querySelector(held))
      ? undefined
      : content(instance, element),
})
