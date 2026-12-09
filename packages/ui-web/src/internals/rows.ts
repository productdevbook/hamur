/**
 * The rows of the grid lists (GridList, DataTable) on web: a row's key and value, and the row that
 * each part inside it reads as its `row` prop, followed while the row's props change. The rows are
 * the author's markup.
 */
import { keyOf } from './composite'
import { attach } from './primitive'
import type { PartHooks } from './primitive'

type RowElement = HTMLElement & { value?: unknown; disabled?: boolean; selectable?: boolean }
type Row = { key: string; value: unknown; disabled: boolean; selectable: boolean }

/** A row's `value`: the property, else the attribute (a string). */
export const valueOf = (row: Element) =>
  (row as RowElement).value ?? row.getAttribute('value') ?? undefined

const readers = new WeakMap<Element, Set<() => void>>()
const last = new WeakMap<Element, Row>()

function rowOf(row: RowElement) {
  const next: Row = {
    key: keyOf(row),
    value: valueOf(row),
    disabled: row.disabled ?? false,
    selectable: row.selectable ?? true,
  }
  const before = last.get(row)
  if (
    before &&
    Object.is(before.value, next.value) &&
    before.disabled === next.disabled &&
    before.selectable === next.selectable
  )
    return before
  last.set(row, next)
  return next
}

/**
 * A row: its key and value; the parts inside it read its props again when they change. Its cells
 * (`cellTag`) bind first, so the row's check finds them.
 */
export const rowHooks = (
  cellTag: string,
  extra?: (host: HTMLElement) => Record<string, unknown>,
): PartHooks => ({
  options(host) {
    for (const child of host.children) if (child.localName === cellTag) attach(child)
    const before = last.get(host)
    if (before && before !== rowOf(host)) {
      queueMicrotask(() => {
        for (const read of readers.get(host) ?? []) read()
      })
    }
    return { key: keyOf(host), value: valueOf(host), ...extra?.(host) }
  },
  bind(_, __, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { attributes: true, attributeFilter: ['value'] })
    return () => observer.disconnect()
  },
})

/** A part placed in a row: its own key and the row around it as `row`. */
export const rowPartHooks = (rowTag: string, extra?: PartHooks): PartHooks => {
  const rowElement = (host: Element) => host.parentElement?.closest<RowElement>(rowTag) ?? undefined
  return {
    ...extra,
    options(host) {
      const row = rowElement(host)
      return { key: keyOf(host), row: row ? rowOf(row) : undefined, ...extra?.options?.(host) }
    },
    bind(element, instance, part) {
      const own = extra?.bind?.(element, instance, part)
      const row = rowElement(part.host)
      if (!row) return own
      let set = readers.get(row)
      if (!set) readers.set(row, (set = new Set()))
      set.add(part.refresh)
      return () => {
        set.delete(part.refresh)
        own?.()
      }
    },
  }
}

/** A group's label: its own key and the key of the group around it. */
export const groupLabelHooks = (groupTag: string): PartHooks => ({
  options(host) {
    const group = host.parentElement?.closest(groupTag)
    return { key: keyOf(host), group: group ? keyOf(group) : undefined }
  },
})

/** A part keyed by its element (a group). */
export const keyed: PartHooks = { options: (host) => ({ key: keyOf(host) }) }
