import type { AnyInstance, PartHandle } from '@hamur/ui-core/primitive/index'
import { isDefaultValue } from './bind'

type Props = Record<string, unknown>

/** What a renderer's part does for a value-holding element and for eager commits: a part made with none does neither. */
export interface PartControls {
  /** The listener to add for an event type (`undefined`: none is), as `bindPart`'s `listen` does. */
  listen(
    instance: AnyInstance,
    types: string[],
    type: string,
    element: Element,
    listener: (event: Event) => void,
    self: { write(): void; commit(): void },
    writers: WeakMap<AnyInstance, Iterable<{ commit(): void }>>,
  ): ((event: Event) => void) | undefined
  changed(instance: AnyInstance, commit: () => void): void
  /** Tracks the part while its primitive shows a `value`; returns what writes it to the element. */
  shown(
    instance: AnyInstance,
    handle: PartHandle<any>,
    slotProps: Props,
    value: unknown,
    server: boolean,
    self: object,
    element: () => Element | undefined,
  ): (() => void) | undefined
  drop(instance: AnyInstance, self: object): void
  /** The attribute an author's (`own`) or the slot's attribute is written under; `null` writes none. */
  attr(
    instance: AnyInstance,
    name: string,
    render: unknown,
    tag: string,
    server: boolean,
    own?: boolean,
  ): string | null | undefined
}

const eager = new WeakMap<AnyInstance, { on: 'change' | 'event'; active: () => boolean }>()
const shownParts = new WeakMap<AnyInstance, Set<object>>()
const isTextControl = (element: Element) =>
  element.tagName === 'TEXTAREA' ||
  (element.tagName === 'INPUT' &&
    !['checkbox', 'radio', 'file'].includes((element as HTMLInputElement).type))
const typeOf = (render: unknown, tag: string) =>
  render && typeof render === 'object' ? (render as { type: unknown }).type : tag

/**
 * The parts of `instance` hear of a commit as soon as what they read changes (`'change'`) or their
 * event was handled (`'event'`), not after Vue's render, while `active` says so.
 */
export const commitEagerly = (
  instance: AnyInstance,
  on: 'change' | 'event',
  active: () => boolean,
) => void eager.set(instance, { on, active })

export const controls: PartControls = {
  listen(instance, types, type, element, listener, self, writers) {
    // A text control's `input` event reports every edit, as a Vue text control listens to; React's
    // `onChange` hears the `change` event too, but a value tracker keeps it from reporting twice.
    if (type === 'change' && types.includes('input') && isTextControl(element)) return undefined
    return (event) => {
      listener(event)
      if (type === 'input' || type === 'change') self.write()
      const soon = eager.get(instance)
      if (soon?.on === 'event' && soon.active())
        for (const part of writers.get(instance) ?? [self]) part.commit()
    }
  },
  changed(instance, commit) {
    for (const part of shownParts.get(instance) ?? []) (part as { write(): void }).write()
    const soon = eager.get(instance)
    if (soon?.on === 'change' && soon.active()) commit()
  },
  shown(instance, handle, slotProps, value, server, self, element) {
    const show =
      !server && value !== undefined && !isDefaultValue(instance)
        ? () => handle.evaluate(slotProps, { read: (cell) => cell.get() }).attrs.value
        : undefined
    let parts = shownParts.get(instance)
    if (!parts) shownParts.set(instance, (parts = new Set()))
    if (!show) {
      parts.delete(self)
      return undefined
    }
    parts.add(self)
    return () => {
      const next = show()
      const target = element() as HTMLInputElement | undefined
      if (target && next !== undefined && target.value !== String(next)) target.value = String(next)
    }
  },
  drop: (instance, self) => void shownParts.get(instance)?.delete(self),
  attr(instance, name, render, tag, server, own) {
    const type = typeOf(render, tag)
    // A native input's `defaultValue` is its initial `value` attribute: the server writes no `defaultvalue`.
    if (own) return name === 'defaultValue' && type === 'input' ? '^value' : undefined
    // An uncontrolled `value` is the default: Vue sets `value` as a property on every patch.
    const asDefault = name === 'value' && !server && isDefaultValue(instance)
    // A textarea's default is its content, which its part renders (the server writes no `defaultvalue`).
    if (asDefault && type === 'textarea') return null
    // A select's value is a property: the server marks the option `selected` instead.
    if (type === 'select' && name === 'value') return '.value'
    return asDefault ? (type === 'input' ? '^value' : 'defaultValue') : undefined
  },
}
