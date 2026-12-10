import { dataTablePrimitive, dataTableTags } from '@hamur/ui-dom/data-table-primitive'
import type {
  DataTableApi,
  DataTableCheckboxPart,
  DataTableHeaderPart,
  DataTableRowPart,
} from '@hamur/ui-dom/data-table-primitive'
import type { DataTableSection } from '@hamur/ui-core'
import { addStatus, afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, NativeBinding, PartHooks } from '../internals/primitive'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-data-table`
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
  `data-table-${slot.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
const marked = (...slots: NativeSlot[]) =>
  slots.map((slot) => `[data-slot="${markOf(slot)}"]`).join(',')
const SLOT_OF = new Map<string, NativeSlot>(NATIVE.map((slot) => [markOf(slot), slot]))
const ALL_NATIVE = marked(...NATIVE)
const ROW_OR_EMPTY = marked('row', 'empty')
const COLUMN_HEADER = marked('columnHeader')
const SECTIONS: Record<string, DataTableSection> = {
  [markOf('header')]: 'header',
  [markOf('body')]: 'body',
  [markOf('footer')]: 'footer',
}
/** The attributes a native part's props are read from. */
const OPTION_ATTRIBUTES = [
  'value',
  'label',
  'disabled',
  'selectable',
  'index',
  'column',
  'column-index',
]

const closestOf = (host: Element, selector: string) =>
  host.parentElement?.closest<HTMLElement>(selector) ?? undefined

/** The section a Row is in: the closest Header, Body or Footer around it. */
const sectionOf = (row: Element): DataTableSection | undefined => {
  const section = closestOf(row, marked('header', 'body', 'footer'))
  return section ? SECTIONS[section.getAttribute('data-slot')!] : undefined
}

const valueOf = (row: Element) => (row as Props).value ?? row.getAttribute('value') ?? undefined

/** A boolean attribute: absent is `fallback`, `"false"` is false. */
const flag = (element: Element, name: string, fallback: boolean) => {
  const value = element.getAttribute(name)
  return value === null ? fallback : value !== 'false'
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

const isEmpty = (row: Element) => row.getAttribute('data-slot') === markOf('empty')

function rowOf(row: HTMLElement): DataTableRowPart {
  if (isEmpty(row))
    return keptRow(row, {
      key: keyOf(row),
      section: 'body' as const,
      value: undefined,
      disabled: false,
      selectable: false,
      placeholder: true,
    })
  return keptRow(row, {
    key: keyOf(row),
    section: sectionOf(row) ?? 'body',
    value: valueOf(row),
    disabled: flag(row, 'disabled', false),
    selectable: flag(row, 'selectable', true),
    index: numberOf(row, 'index'),
  })
}

const headerOf = (header: HTMLElement): DataTableHeaderPart =>
  keptHeader(header, { key: keyOf(header), column: textOf(header, 'column') })

function checkboxOf(checkbox: HTMLElement): DataTableCheckboxPart {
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
    const { controller } = instance.api as unknown as DataTableApi
    const observer = new MutationObserver(() => controller.invalidateOrder())
    observer.observe(element, { childList: true })
    return () => observer.disconnect()
  },
}

const ATTRIBUTE_KIND = /^(?:string|number|boolean|enum)$/

/** The options of a native slot that are properties, not attributes: a value or a callback. */
const propertiesOf = (slot: NativeSlot) => {
  const props = (
    dataTablePrimitive.slots[slot] as {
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

/**
 * Binds the table's native parts inside `table` to the Root `host`, and again as they come, go
 * and change their attributes or property options.
 */
function bindNative(
  table: HTMLElement,
  host: HTMLElement,
  instance: { readonly destroyed: boolean; commit(): void },
  bindPart: (slot: string, element: HTMLElement, props: Props) => NativeBinding,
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
  const unbind = (entry: { binding: NativeBinding; restore: () => void }) => {
    entry.binding()
    entry.restore()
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
      const restore = watchProperties(element, propertiesOf(slot), changedProperty)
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
  }
  scan(false)
  const observer = new MutationObserver(() => scan(true))
  observer.observe(table, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-slot', ...OPTION_ATTRIBUTES],
  })
  return () => {
    observer.disconnect()
    for (const entry of bound.values()) unbind(entry)
    bound.clear()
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

const parts: Elements<typeof dataTablePrimitive, typeof dataTableTags> = defineParts(
  dataTablePrimitive,
  dataTableTags,
  {
    parts: {
      // The table's own name, the direction around it, `onHighlightChange` as an event too, the
      // status region after the table, and the controller after each commit.
      root: {
        options: (host) => ({
          ...tableLabels(host),
          ...changeEvents(host, ['highlight']),
          direction: isRtl(host) ? 'rtl' : 'ltr',
        }),
        bind(element, instance, { host, refresh, bindPart }) {
          const removeStatus = addStatus(host, `${ROOT}-status`, 'append')
          const unbindNative = bindNative(element, host, instance, bindPart)
          const labels = new MutationObserver(refresh)
          labels.observe(element, {
            attributes: true,
            attributeFilter: ['aria-label', 'aria-labelledby'],
          })
          const sync = () => (instance.api as unknown as DataTableApi).sync()
          const stop = afterCommit(host, instance, sync)
          queueMicrotask(() => {
            if (!instance.destroyed && host.isConnected) sync()
          })
          return () => {
            labels.disconnect()
            stop()
            unbindNative()
            removeStatus()
          }
        },
      },
      header: section,
      body: section,
      footer: section,
      sortTrigger: inHeader,
      sortIndicator: inHeader,
      rowCheckbox: {
        options(host) {
          const row = rowElement(host)
          return { key: keyOf(host), row: row ? rowOf(row) : undefined }
        },
        bind: following(rowElement, ['value', 'disabled', 'selectable', 'index']),
      },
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
 * A part whose element is the author's native one (`<tr data-slot="data-table-row">`): its tag,
 * its `data-slot`, and its options, read from the element's attributes (`value`, `disabled`,
 * `selectable="false"`, `column-index`) and properties (`value`, `onAction`).
 */
export interface NativePart {
  readonly tag: string
  readonly dataSlot: string
  readonly options: readonly string[]
}

type ElementClass = { new (): HTMLElement; prototype: HTMLElement }

const native = (slot: NativeSlot): NativePart => {
  const props = (
    dataTablePrimitive.slots[slot] as { props: Record<string, { internal?: boolean }> }
  ).props
  return {
    tag: dataTableTags[slot],
    dataSlot: markOf(slot),
    options: Object.keys(props).filter((key) => key !== 'key' && !props[key].internal),
  }
}

/**
 * A table of rows the reader sorts, selects and moves through: `<hamur-data-table>` around your
 * `<table>`. The table's own parts are your native elements, each marked with its part's
 * `data-slot` (`<tr data-slot="data-table-row">`), as the HTML parser keeps them in a table;
 * SortTrigger, RowCheckbox, SelectAllCheckbox and their indicators are elements inside the cells.
 * Its status region follows the table.
 */
export const DataTable: Record<
  | 'Root'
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
  SortTrigger: parts.SortTrigger,
  SortIndicator: parts.SortIndicator,
  RowCheckbox: parts.RowCheckbox,
  SelectAllCheckbox: parts.SelectAllCheckbox,
  CheckboxIndicator: parts.CheckboxIndicator,
  Empty: native('empty'),
}
