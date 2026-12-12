import { keyOf } from './composite'
import type { PartHooks } from './primitive'

type Props = Record<string, any>

/** Marks the children a part rendered from its model, as opposed to the ones the author wrote. */
export const GENERATED = 'data-generated'

const updates = new WeakMap<Element, () => void>()

/** Renders a generated child again after its model changed. */
export const updateModel = (element: Element) => updates.get(element)?.()

/**
 * Reconciles the generated children of `host`: one element of `tag` per model, in order, each
 * given its model as `prop`. Children the author wrote are left alone.
 */
export function reconcile<M>(
  host: HTMLElement,
  tag: string,
  prop: string,
  models: readonly M[],
  id: (model: M) => string | number,
  fill?: (child: HTMLElement) => void,
  before?: Element,
) {
  const doc = host.ownerDocument
  const current = new Map<string, HTMLElement>()
  for (const child of host.children)
    if (child.localName === tag && child.hasAttribute(GENERATED))
      current.set((child as HTMLElement).dataset.id!, child as HTMLElement)
  let cursor: Element | null =
    before === undefined ? host.firstElementChild : before.nextElementSibling
  for (const model of models) {
    const key = String(id(model))
    let child = current.get(key)
    current.delete(key)
    if (!child) {
      child = doc.createElement(tag)
      child.setAttribute(GENERATED, '')
      child.dataset.id = key
      ;(child as Props)[prop] = model
      fill?.(child)
    } else if ((child as Props)[prop] !== model) {
      ;(child as Props)[prop] = model
      updates.get(child)?.()
    }
    if (child !== cursor) host.insertBefore(child, cursor)
    else cursor = cursor.nextElementSibling
  }
  for (const stale of current.values()) stale.remove()
}

export const authored = (host: HTMLElement) =>
  [...host.children].some((child) => !child.hasAttribute(GENERATED))

export const modelPart = (
  prop: string,
  render?: (host: HTMLElement, model: any) => void,
  key?: (host: HTMLElement) => string | undefined,
): PartHooks => ({
  options: (host) => ({ key: key?.(host) ?? keyOf(host), [prop]: (host as Props)[prop] }),
  bind(_, __, { host, refresh }) {
    const sync = () => {
      refresh()
      if (host.hasAttribute(GENERATED) && !authored(host)) render?.(host, (host as Props)[prop])
    }
    updates.set(host, sync)
    if (host.hasAttribute(GENERATED)) render?.(host, (host as Props)[prop])
    return () => updates.delete(host)
  },
})
