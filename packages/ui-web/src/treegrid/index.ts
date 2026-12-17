import { treegridPrimitive, treegridTags, getTreegridRows } from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridApi,
  TreegridCheckboxPart,
  TreegridHeaderPart,
  TreegridOptions,
  TreegridRowPart,
  TreegridView,
} from '@hamur/ui-dom/treegrid-primitive'
import type { TreegridSection } from '@hamur/ui-dom/treegrid'
import type { TreeRow } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { addStatus, afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, NativeBinding, PartHooks } from '../internals/primitive'
import { valueKey } from '../internals/template'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-treegrid`
const ROW_CHECKBOX = `${ROOT}-row-checkbox`
const SELECT_ALL = `${ROOT}-select-all-checkbox`

/** The table's own parts: the author's native elements, each marked with its part's `data-slot`. */
const NATIVE = [
  'caption',
  'header',
  'body',
  'footer',
  'row',
  'columnHeader',
  'rowHeader',
  'cell',
  'empty',
] as const
type NativeSlot = (typeof NATIVE)[number]

const markOf = (slot: string) =>
  `treegrid-${slot.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
const marked = (...slots: NativeSlot[]) =>
  slots.map((slot) => `[data-slot="${markOf(slot)}"]`).join(',')
const SLOT_OF = new Map<string, NativeSlot>(NATIVE.map((slot) => [markOf(slot), slot]))
const ALL_NATIVE = marked(...NATIVE)
const ROW_OR_EMPTY = marked('row', 'empty')
const COLUMN_HEADER = marked('columnHeader')
const BODY = marked('body')
const SECTIONS: Record<string, TreegridSection> = {
  [markOf('header')]: 'header',
  [markOf('body')]: 'body',
  [markOf('footer')]: 'footer',
}
/** The attributes a native part's props are read from. */
const OPTION_ATTRIBUTES = ['value', 'label', 'index', 'column', 'column-index']

const closestOf = (host: Element, selector: string) =>
  host.parentElement?.closest<HTMLElement>(selector) ?? undefined

/** The section a Row is in: the closest Header, Body or Footer around it. */
const sectionOf = (row: Element): TreegridSection | undefined => {
  const section = closestOf(row, marked('header', 'body', 'footer'))
  return section ? SECTIONS[section.getAttribute('data-slot')!] : undefined
}

const numberOf = (element: Element, name: string) => {
  const value = element.getAttribute(name)
  return value === null || value === '' ? undefined : Number(value)
}

const textOf = (element: Element, name: string) => element.getAttribute(name) ?? undefined

/** The same object while its entries are the same: a part's props change only when they do. */
function keeper() {
  const cache = new WeakMap<Element, object>()
  return function kept<T extends object>(element: Element, next: T): T {
    const before = cache.get(element) as T | undefined
    if (
      before &&
      Object.keys(next).length === Object.keys(before).length &&
      Object.keys(next).every((key) => Object.is(before[key as never], next[key as never]))
    )
      return before
    cache.set(element, next)
    return next
  }
}
const keptRow = keeper()
const keptHeader = keeper()
const keptCheckbox = keeper()
const keptProps = keeper()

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

const isEmpty = (row: Element) => row.getAttribute('data-slot') === markOf('empty')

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

const headerOf = (header: HTMLElement): TreegridHeaderPart =>
  keptHeader(header, { key: keyOf(header), column: textOf(header, 'column') })

function checkboxOf(checkbox: HTMLElement): TreegridCheckboxPart {
  const disabled = checkbox.hasAttribute('disabled')
  if (checkbox.localName === SELECT_ALL)
    return keptCheckbox(checkbox, { kind: 'all' as const, disabled })
  const row = closestOf(checkbox, ROW_OR_EMPTY)
  return keptCheckbox(checkbox, {
    kind: 'row' as const,
    row: row ? rowOf(row) : undefined,
    disabled,
  })
}

const rowElement = (host: HTMLElement) => closestOf(host, ROW_OR_EMPTY)

/** The props of a native part, read from its attributes and the parts around it. */
function propsOf(slot: NativeSlot, element: HTMLElement): Props {
  const key = keyOf(element)
  switch (slot) {
    case 'row':
      return keptProps(element, {
        ...rowOf(element),
        label: textOf(element, 'label'),
        onAction: (element as Props).onAction,
      })
    case 'columnHeader':
    case 'rowHeader':
    case 'cell': {
      const row = rowElement(element)
      return keptProps(element, {
        key,
        row: row ? rowOf(row) : undefined,
        columnIndex: numberOf(element, 'column-index'),
        ...(slot === 'columnHeader'
          ? { column: textOf(element, 'column'), label: textOf(element, 'label') }
          : {}),
      })
    }
    default:
      return keptProps(element, { key })
  }
}

/** Reads `read` again when the attributes `names` of the element `around` finds change. */
const following = (around: (host: HTMLElement) => HTMLElement | undefined, names: string[]) =>
  function bind(
    _: HTMLElement,
    __: unknown,
    { host, refresh }: { host: HTMLElement; refresh(): void },
  ) {
    const element = around(host)
    if (!element) return undefined
    const observer = new MutationObserver(refresh)
    observer.observe(element, { attributes: true, attributeFilter: names })
    return () => observer.disconnect()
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

const ATTRIBUTE_KIND = /^(?:string|number|boolean|enum)$/

/** The options of a native slot that are properties, not attributes: a value or a callback. */
const propertiesOf = (slot: NativeSlot) => {
  const props = (
    treegridPrimitive.slots[slot] as {
      props: Record<string, { kind: string; internal?: boolean }>
    }
  ).props
  return Object.keys(props).filter(
    (key) => key !== 'key' && !props[key].internal && !ATTRIBUTE_KIND.test(props[key].kind),
  )
}

/**
 * Makes the property options `names` of a native element accessors that call `changed` when set,
 * keeping a value set before; returns the restore, which leaves the values as plain properties.
 */
function watchProperties(element: HTMLElement, names: string[], changed: () => void) {
  const own = element as Props
  const values = new Map<string, unknown>()
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(own, name)) {
      values.set(name, own[name])
      delete own[name]
    }
    Object.defineProperty(own, name, {
      configurable: true,
      enumerable: true,
      get: () => values.get(name),
      set(value: unknown) {
        if (Object.is(values.get(name), value)) return
        values.set(name, value)
        changed()
      },
    })
  }
  return () => {
    for (const name of names) {
      delete own[name]
      if (values.has(name)) own[name] = values.get(name)
    }
  }
}

const unbind = (entry: { binding: NativeBinding; restore: () => void }) => {
  entry.binding()
  entry.restore()
}

/**
 * Binds the table's native parts inside `table` to the Root `host`, and again as they come, go
 * and change their attributes or property options.
 */
function bindNative(
  table: HTMLElement,
  host: HTMLElement,
  instance: { readonly destroyed: boolean; commit(): void },
  bindPart: (slot: string, element: HTMLElement, props: Props) => NativeBinding,
  scanned: () => void,
) {
  const bound = new Map<
    HTMLElement,
    { slot: NativeSlot; props: Props; binding: NativeBinding; restore: () => void }
  >()
  let queued = false
  const changedProperty = () => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      scan(true)
    })
  }
  const scan = (commit: boolean) => {
    if (instance.destroyed) return
    let changed = false
    const seen = new Set<HTMLElement>()
    for (const element of table.querySelectorAll<HTMLElement>(ALL_NATIVE)) {
      if (element.closest(ROOT) !== host) continue
      const slot = SLOT_OF.get(element.getAttribute('data-slot')!)!
      seen.add(element)
      const entry = bound.get(element)
      if (entry?.slot === slot) {
        const props = propsOf(slot, element)
        if (entry.props !== props) {
          entry.props = props
          entry.binding.update(props)
          changed = true
        }
        continue
      }
      if (entry) unbind(entry)
      const restore = watchProperties(
        element,
        slot === 'body' ? [...propertiesOf(slot), 'renderRow'] : propertiesOf(slot),
        changedProperty,
      )
      const props = propsOf(slot, element)
      bound.set(element, { slot, props, binding: bindPart(slot, element, props), restore })
      changed = true
    }
    for (const [element, entry] of bound) {
      if (seen.has(element)) continue
      unbind(entry)
      bound.delete(element)
      changed = true
    }
    if (changed && commit) instance.commit()
    scanned()
  }
  scan(false)
  const observer = new MutationObserver(() => scan(true))
  observer.observe(table, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-slot', ...OPTION_ATTRIBUTES],
  })
  return {
    rescan: () => scan(true),
    stop() {
      observer.disconnect()
      for (const entry of bound.values()) unbind(entry)
      bound.clear()
    },
  }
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
        if (!element.hasAttribute('data-slot')) element.setAttribute('data-slot', markOf('row'))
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

const headerElement = (host: HTMLElement) => closestOf(host, COLUMN_HEADER)

/** A part of a ColumnHeader: its key and the header's column. */
const inHeader: PartHooks = {
  options(host) {
    const header = headerElement(host)
    return { key: keyOf(host), header: header ? headerOf(header) : undefined }
  },
  bind: following(headerElement, ['column']),
}

const checkboxElement = (host: HTMLElement) => closestOf(host, `${ROW_CHECKBOX},${SELECT_ALL}`)

const inRow: PartHooks = {
  options(host) {
    const row = rowElement(host)
    return { key: keyOf(host), row: row ? rowOf(row) : undefined }
  },
  bind: following(rowElement, ['label', 'index']),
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
          let native: ReturnType<typeof bindNative> | undefined
          const rows = bindRows(element, host, instance, () => native?.rescan())
          native = bindNative(element, host, instance, bindPart, rows.paint)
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
            native?.stop()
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
      checkboxIndicator: {
        options(host) {
          const checkbox = checkboxElement(host)
          return { key: keyOf(host), checkbox: checkbox ? checkboxOf(checkbox) : undefined }
        },
        bind: following(checkboxElement, ['disabled']),
      },
    },
    native: NATIVE,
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

const native = (slot: NativeSlot): NativePart => {
  const props = (treegridPrimitive.slots[slot] as { props: Record<string, { internal?: boolean }> })
    .props
  return {
    tag: treegridTags[slot],
    dataSlot: markOf(slot),
    options: [
      ...Object.keys(props).filter((key) => key !== 'key' && !props[key]!.internal),
      ...(slot === 'body' ? ['renderRow'] : []),
    ],
  }
}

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
  Caption: native('caption'),
  Header: native('header'),
  Body: native('body'),
  Footer: native('footer'),
  Row: native('row'),
  ColumnHeader: native('columnHeader'),
  RowHeader: native('rowHeader'),
  Cell: native('cell'),
  RowToggle: parts.RowToggle,
  SortTrigger: parts.SortTrigger,
  SortIndicator: parts.SortIndicator,
  RowCheckbox: parts.RowCheckbox,
  SelectAllCheckbox: parts.SelectAllCheckbox,
  CheckboxIndicator: parts.CheckboxIndicator,
  Empty: native('empty'),
}
