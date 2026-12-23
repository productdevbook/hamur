import { treegridPrimitive, treegridTags, getTreegridRows } from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridApi,
  TreegridOptions,
  TreegridRowPart,
  TreegridView,
} from '@hamur/ui-dom/treegrid-primitive'
import type { TreeRow } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { keeper, nativeTable, nativeTableSlots, numberOf } from '@hamur/ui-dom/native-table'
import { addStatus, afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { valueKey } from '../internals/template'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-treegrid`
const { native, bindNative, sectionOf, inRow, inHeader, inCheckbox } = nativeTable(
  treegridPrimitive.slots,
  treegridTags,
  ROOT,
  keyOf,
  rowOf,
  ['label', 'index'],
  'renderRow',
)
const keptRow = keeper()

const BODY = `[data-slot="${native.body.dataSlot}"]`
/** The visible rows of a Root, by key, each the same object while it shows the same. */
const stores = new WeakMap<Element, Map<string, TreeRow>>()

const keyOfRow = (value: unknown, itemToStringValue: ((item: any) => string) | undefined) =>
  String(itemToStringValue?.(value) ?? (typeof value === 'object' ? valueKey(value) : value))

/** The visible row of a body row: the `row` property its renderer gave, else the row its `value` names. */
function treeRowOf(row: HTMLElement): TreeRow | undefined {
  const own = (row as Props).row as TreeRow | undefined
  if (own) return own
  const value = row.getAttribute('value')
  const host = row.closest(ROOT)
  return value === null || !host ? undefined : stores.get(host)?.get(value)
}

const isEmpty = (row: Element) => row.getAttribute('data-slot') === native.empty.dataSlot

function rowOf(row: HTMLElement): TreegridRowPart {
  if (isEmpty(row))
    return keptRow(row, { key: keyOf(row), section: 'body' as const, placeholder: true })
  return keptRow(row, {
    key: keyOf(row),
    section: sectionOf(row) ?? 'body',
    row: treeRowOf(row),
    index: numberOf(row, 'index'),
  })
}

const keyed: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

/**
 * The author's `aria-label` and `aria-labelledby` on the table, read once it is there; a name set
 * on the Root element itself, its own slot prop, stays.
 */
function tableLabels(host: HTMLElement) {
  const table = host.firstElementChild
  if (!table) return {}
  return Object.fromEntries(
    Object.entries(authorLabels(table)).filter(([, value]) => value !== undefined),
  )
}

/** A row group: its rows' order is read again when its rows change. */
const section: PartHooks = {
  bind(element, instance) {
    const { controller } = instance.api as unknown as TreegridApi
    const observer = new MutationObserver(() => controller.invalidateOrder())
    observer.observe(element, { childList: true })
    return () => observer.disconnect()
  },
}

/** Whether two visible rows show the same: the row part a Row hands its parts changes only when it does. */
const sameRow = (a: TreeRow | undefined, b: TreeRow) =>
  a !== undefined &&
  a.value === b.value &&
  a.level === b.level &&
  a.posinset === b.posinset &&
  a.setsize === b.setsize &&
  a.expandable === b.expandable &&
  a.expanded === b.expanded &&
  a.loaded === b.loaded &&
  a.disabled === b.disabled &&
  a.parent === b.parent

/**
 * Keeps the visible rows of the treegrid, and renders the body's rows from them: the Body's
 * `renderRow(row, index)` returns the row element of each visible row, which is kept while the row
 * stays visible and given its `row` as a property. A row written in the markup names its item with
 * `value` instead. Rows are drawn again after each change of the tree, and when `renderRow` is set.
 */
function bindRows(
  table: HTMLElement,
  host: HTMLElement,
  instance: AnyInstance,
  changed: () => void,
) {
  const rendered = new Map<string, HTMLElement & Props>()
  const visible = new Map<string, TreeRow>()
  stores.set(host, visible)
  let order: string[] = []
  let owner: Element | undefined
  let made: unknown
  const clear = () => {
    for (const element of rendered.values()) element.remove()
    rendered.clear()
  }
  const paint = () => {
    if (instance.destroyed) return
    const body = [...table.querySelectorAll<HTMLElement & Props>(BODY)].find(
      (element) => element.closest(ROOT) === host,
    )
    const render = body?.renderRow
    if (!body || typeof render !== 'function') return
    if (body !== owner || render !== made) {
      clear()
      owner = body
      made = render
    }
    for (const [key, element] of rendered)
      if (!visible.has(key)) {
        element.remove()
        rendered.delete(key)
      }
    let previous: Element | null = null
    order.forEach((key, index) => {
      const row = visible.get(key)!
      let element = rendered.get(key)
      if (!element) {
        element = render(row, index) as (HTMLElement & Props) | undefined
        if (!element?.setAttribute) return
        if (!element.hasAttribute('data-slot'))
          element.setAttribute('data-slot', native.row.dataSlot)
        element.row = row
        rendered.set(key, element)
      } else if (element.row !== row) element.row = row
      if (previous) {
        if (previous.nextElementSibling !== element) previous.after(element)
      } else if (body.firstElementChild !== element) body.prepend(element)
      previous = element
    })
  }
  const stop = instance.watch((tracker) => {
    const view = instance.view(tracker) as { state: TreegridView; options: TreegridOptions }
    const rows = getTreegridRows(view.state, view.options)
    order = rows.map((row) => keyOfRow(row.value, view.options.itemToStringValue))
    const kept = new Set(order)
    for (const key of visible.keys()) if (!kept.has(key)) visible.delete(key)
    rows.forEach((row, index) => {
      const before = visible.get(order[index]!)
      if (!sameRow(before, row)) visible.set(order[index]!, row)
    })
    paint()
    changed()
  })
  return {
    paint,
    stop() {
      stop()
      clear()
      stores.delete(host)
    },
  }
}

const parts: Elements<typeof treegridPrimitive, typeof treegridTags> = defineParts(
  treegridPrimitive,
  treegridTags,
  {
    parts: {
      // The table's own name, the direction around it, the status region after the table, the
      // body's rows, and the controller after each commit.
      root: {
        options: (host) => ({
          ...tableLabels(host),
          direction: isRtl(host) ? 'rtl' : 'ltr',
        }),
        bind(element, instance, { host, refresh, bindPart }) {
          const removeStatus = addStatus(host, `${ROOT}-status`, 'append')
          let bindings: ReturnType<typeof bindNative> | undefined
          const rows = bindRows(element, host, instance, () => bindings?.rescan())
          bindings = bindNative(element, host, instance, bindPart, rows.paint)
          const labels = new MutationObserver(refresh)
          labels.observe(element, {
            attributes: true,
            attributeFilter: ['aria-label', 'aria-labelledby'],
          })
          const sync = () => (instance.api as unknown as TreegridApi).sync()
          const stop = afterCommit(host, instance, sync)
          queueMicrotask(() => {
            if (!instance.destroyed && host.isConnected) sync()
          })
          return () => {
            labels.disconnect()
            stop()
            rows.stop()
            bindings?.stop()
            removeStatus()
          }
        },
      },
      header: section,
      body: section,
      footer: section,
      rowToggle: inRow,
      sortTrigger: inHeader,
      sortIndicator: inHeader,
      rowCheckbox: inRow,
      selectAllCheckbox: keyed,
      checkboxIndicator: inCheckbox,
    },
    native: nativeTableSlots,
  },
)

/**
 * A part whose element is the author's native one (`<tr data-slot="treegrid-row">`): its tag,
 * its `data-slot`, and its options, read from the element's attributes (`label`, `column`,
 * `column-index`) and properties (`row`, `onAction`; the Body's `renderRow`).
 */
export interface NativePart {
  readonly tag: string
  readonly dataSlot: string
  readonly options: readonly string[]
}

type ElementClass = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A table whose rows form a tree: `<hamur-treegrid>` around your `<table>`. The table's own parts
 * are your native elements, each marked with its part's `data-slot` (`<tr
 * data-slot="treegrid-row">`); RowToggle, SortTrigger, RowCheckbox, SelectAllCheckbox and the
 * indicators are elements inside the cells. The tree is the Root's `items` and `getItemChildren`;
 * the body's rows are what the Body's `renderRow(row, index)` returns, one `<tr>` for each
 * visible row, which the treegrid keeps while the row stays visible. Its status region follows
 * the table.
 */
export const Treegrid: Record<
  | 'Root'
  | 'RowToggle'
  | 'SortTrigger'
  | 'SortIndicator'
  | 'RowCheckbox'
  | 'SelectAllCheckbox'
  | 'CheckboxIndicator',
  ElementClass
> &
  Record<
    | 'Caption'
    | 'Header'
    | 'Body'
    | 'Footer'
    | 'Row'
    | 'ColumnHeader'
    | 'RowHeader'
    | 'Cell'
    | 'Empty',
    NativePart
  > = {
  Root: parts.Root,
  Caption: native.caption,
  Header: native.header,
  Body: native.body,
  Footer: native.footer,
  Row: native.row,
  ColumnHeader: native.columnHeader,
  RowHeader: native.rowHeader,
  Cell: native.cell,
  RowToggle: parts.RowToggle,
  SortTrigger: parts.SortTrigger,
  SortIndicator: parts.SortIndicator,
  RowCheckbox: parts.RowCheckbox,
  SelectAllCheckbox: parts.SelectAllCheckbox,
  CheckboxIndicator: parts.CheckboxIndicator,
  Empty: native.empty,
}
