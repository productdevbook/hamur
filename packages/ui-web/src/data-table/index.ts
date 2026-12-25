import { SERVER } from '@hamur/ui-dom/server-base'
import { dataTablePrimitive, dataTableTags } from '@hamur/ui-dom/data-table-primitive'
import type { DataTableApi, DataTableRowPart } from '@hamur/ui-dom/data-table-primitive'
import { keeper, nativeTable, nativeTableSlots, numberOf } from '@hamur/ui-dom/native-table'
import { addStatus, afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-data-table`
const { native, bindNative, sectionOf, inRow, inHeader, inCheckbox } = nativeTable(
  dataTablePrimitive.slots,
  dataTableTags,
  ROOT,
  keyOf,
  rowOf,
  ['value', 'disabled', 'selectable', 'index'],
)
const keptRow = keeper()

const valueOf = (row: Element) => (row as Props).value ?? row.getAttribute('value') ?? undefined

/** A boolean attribute: absent is `fallback`, `"false"` is false. */
const flag = (element: Element, name: string, fallback: boolean) => {
  const value = element.getAttribute(name)
  return value === null ? fallback : value !== 'false'
}

const isEmpty = (row: Element) => row.getAttribute('data-slot') === native.empty.dataSlot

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
          const bindings = bindNative(element, host, instance, bindPart)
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
            bindings.stop()
            removeStatus()
          }
        },
      },
      row: {
        bind(element, instance) {
          if (!SERVER) return
          const row = rowOf(element)
          if (row.section !== 'body') return
          const { controller } = instance.api as unknown as DataTableApi
          return controller.registerRow(element, () => ({ ...row, getRowHeader: () => null }))
        },
      },
      header: section,
      body: section,
      footer: section,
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
  Caption: native.caption,
  Header: native.header,
  Body: native.body,
  Footer: native.footer,
  Row: native.row,
  ColumnHeader: native.columnHeader,
  RowHeader: native.rowHeader,
  Cell: native.cell,
  SortTrigger: parts.SortTrigger,
  SortIndicator: parts.SortIndicator,
  RowCheckbox: parts.RowCheckbox,
  SelectAllCheckbox: parts.SelectAllCheckbox,
  CheckboxIndicator: parts.CheckboxIndicator,
  Empty: native.empty,
}
