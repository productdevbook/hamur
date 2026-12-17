import {
  ElementRef,
  InjectionToken,
  afterEveryRender,
  afterRenderEffect,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import type { DataTableSection } from '@hamur/ui-core'
import { dataTablePrimitive, getDataTableCheckboxInfo } from '@hamur/ui-dom/data-table-primitive'
import type {
  DataTableApi,
  DataTableCheckboxPart,
  DataTableHeaderPart,
  DataTableOptions,
  DataTableRowPart,
  DataTableView,
} from '@hamur/ui-dom/data-table-primitive'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { injectDirection } from '../internals/direction'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectNaming } from '../internals/tagParts'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

const EMPTY_ROWS: readonly unknown[] = []

/** What a Header, Body or Footer tells its rows. */
interface SectionContext {
  section: DataTableSection
}

const DATA_TABLE_SECTION = new InjectionToken<SectionContext>('BaseUiDataTableSection')
const section = (value: DataTableSection): Provider => ({
  provide: DATA_TABLE_SECTION,
  useValue: { section: value },
})
export const provideDataTableHeader = section('header')
export const provideDataTableBody = section('body')
export const provideDataTableFooter = section('footer')

const BODY: SectionContext = { section: 'body' }

function injectSectionContext(part: string, inBody = false) {
  const context = inject(DATA_TABLE_SECTION, { optional: true })
  if (context === null) {
    if (inBody) return BODY
    throw new Error(
      `Base UI: DataTableSectionContext is missing. <DataTable.${part}> must be placed within ` +
        '<DataTable.Header>, <DataTable.Body> or <DataTable.Footer>.',
    )
  }
  return context
}

interface RowContext {
  row: Signal<DataTableRowPart>
}
const DATA_TABLE_ROW = new InjectionToken<RowContext>('BaseUiDataTableRow')
/** The Row, and the Empty row, tell the parts inside them their row. */
export const provideDataTableRow: Provider = {
  provide: DATA_TABLE_ROW,
  useFactory: () => ({}) as RowContext,
}

function injectRowContext(part: string) {
  const context = inject(DATA_TABLE_ROW, { optional: true })
  if (context === null) {
    throw new Error(
      `Base UI: DataTableRowContext is missing. <DataTable.${part}> must be placed within ` +
        '<DataTable.Row>.',
    )
  }
  return context
}

interface ColumnHeaderContext {
  header: Signal<DataTableHeaderPart>
}
const DATA_TABLE_COLUMN_HEADER = new InjectionToken<ColumnHeaderContext>(
  'BaseUiDataTableColumnHeader',
)
export const provideDataTableColumnHeader: Provider = {
  provide: DATA_TABLE_COLUMN_HEADER,
  useFactory: () => ({}) as ColumnHeaderContext,
}

function injectColumnHeaderContext(part: string) {
  const context = inject(DATA_TABLE_COLUMN_HEADER, { optional: true })
  if (context === null) {
    throw new Error(
      `Base UI: DataTableColumnHeaderContext is missing. <DataTable.${part}> must be placed ` +
        'within <DataTable.ColumnHeader>.',
    )
  }
  return context
}

interface CheckboxContext {
  checkbox: Signal<DataTableCheckboxPart>
}
const DATA_TABLE_CHECKBOX = new InjectionToken<CheckboxContext>('BaseUiDataTableCheckbox')
export const provideDataTableCheckbox: Provider = {
  provide: DATA_TABLE_CHECKBOX,
  useFactory: () => ({}) as CheckboxContext,
}

const apiOf = (root: ReturnType<typeof injectRoot>) =>
  instanceOf(root).api as unknown as DataTableApi

/** The Virtualizer host a `Virtualizer` among the table's children registers with. */
export const provideDataTableVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(dataTablePrimitive))
  let host: ReturnType<typeof createVirtualizerHost> | undefined
  return {
    // The instance is made from the inputs, which are bound after the parts are created.
    get host() {
      return (host ??= createVirtualizerHost({
        componentName: 'DataTable',
        itemAria: 'none',
        layout: 'table',
        registry: apiOf(root).virtualizer,
      }))
    },
    state: computed(() => ({
      collection: ((root.options?.() as { rows?: readonly unknown[] } | undefined)?.rows ??
        EMPTY_ROWS) as never,
      groups: null,
      activeItem: null,
      columns: null,
    })),
  }
})

/**
 * The status region is the table's next sibling. The development checks and the row order run
 * after the Root renders.
 */
export function injectDataTableRoot(owner: Owner): PartHooks {
  const root = injectRoot(dataTablePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const optimisticValue = injectOptimistic(root, owner, 'value')
  const optimisticSort = injectOptimistic(root, owner, 'sort', 'value')
  const naming = injectNaming(host, false)
  const model = injectModel(root, (state, options) => {
    const view = state as DataTableView
    void [view.revision, view.sort, view.value, view.mounted]
    void (options as DataTableOptions).rows
    return null
  })
  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  afterRenderEffect(() => {
    void model()
    void root.options!()
    untracked(() => apiOf(root).sync())
  })
  // Rows a sort moved keep their registrations: the document order is read again.
  afterEveryRender(() => apiOf(root).controller.invalidateOrder())
  return {
    root,
    options: () => ({
      ...optimisticValue(),
      ...optimisticSort(),
      direction: direction(),
      isRowEqualToValue: owner.isRowEqualToValue(),
      isRowDisabled: owner.isRowDisabled(),
    }),
    props: naming,
  }
}

/** A part with a key of its own. */
export function injectDataTableKeyed(_owner?: object): PartHooks {
  const root = injectRoot(dataTablePrimitive)
  const key = newKey()
  return { root, props: () => ({ key }) }
}

const sameRow = (a: DataTableRowPart, b: DataTableRowPart) =>
  a.key === b.key &&
  a.section === b.section &&
  Object.is(a.value, b.value) &&
  a.disabled === b.disabled &&
  a.selectable === b.selectable &&
  a.index === b.index &&
  a.columnStart === b.columnStart &&
  a.columnEnd === b.columnEnd

/**
 * A Row tells its parts its `DataTableRowPart`. A Virtualizer's row gives it its index, its
 * style, its `data-index` and the ref that measures it.
 */
export function injectDataTableRow(owner: Owner): PartHooks {
  const root = injectRoot(dataTablePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const outer = inject(DATA_TABLE_SECTION, { optional: true })?.section
  const virtualRow = injectVirtualizerItem(outer !== 'header' && outer !== 'footer')
  const { section: own } = injectSectionContext('Row', virtualRow != null)
  const key = newKey()
  const index = computed(() => (owner.index() as number | undefined) ?? virtualRow?.().index)
  const row = computed<DataTableRowPart>(
    () => ({
      key,
      section: own,
      value: owner.value(),
      disabled: owner.disabled(),
      selectable: owner.selectable(),
      index: index(),
      columnStart: virtualRow?.().props.columnStart,
      columnEnd: virtualRow?.().props.columnEnd,
    }),
    { equal: sameRow },
  )
  Object.assign(inject(DATA_TABLE_ROW), { row } satisfies RowContext)
  if (virtualRow) {
    effect(() => {
      const dataIndex = virtualRow()['elementProps']['data-index']
      untracked(() => host.setAttribute('data-index', String(dataIndex)))
    })
    let measure: ((element: Element | null) => void) | undefined
    effect(() => {
      const ref = virtualRow().elementProps['ref'] as typeof measure
      untracked(() => {
        if (ref !== measure) {
          measure?.(null)
          measure = ref
          ref?.(host)
        }
      })
    })
    inject(DestroyRef).onDestroy(() => measure?.(null))
  }
  return {
    root,
    props: () => ({ key, section: own, index: index() }),
    style: () => virtualRow?.().elementProps['style'] as Record<string, unknown> | undefined,
  }
}

function cellOf(part: string) {
  const root = injectRoot(dataTablePrimitive)
  const { row } = injectRowContext(part)
  const key = newKey()
  return { key, row, hooks: { root, props: () => ({ key, row: row() }) } satisfies PartHooks }
}

export const injectDataTableCell = (_owner?: object) => cellOf('Cell').hooks
export const injectDataTableRowHeader = (_owner?: object) => cellOf('RowHeader').hooks

/** The ColumnHeader tells its SortTrigger and SortIndicator its key and column. */
export function injectDataTableColumnHeader(owner: Owner): PartHooks {
  const { key, hooks } = cellOf('ColumnHeader')
  const header = computed<DataTableHeaderPart>(() => ({ key, column: owner.column() }), {
    equal: (a, b) => a.key === b.key && a.column === b.column,
  })
  Object.assign(inject(DATA_TABLE_COLUMN_HEADER), { header } satisfies ColumnHeaderContext)
  return hooks
}

function injectHeaderPart(part: string): PartHooks {
  const root = injectRoot(dataTablePrimitive)
  const { header } = injectColumnHeaderContext(part)
  const key = newKey()
  return { root, props: () => ({ key, header: header() }) }
}

export const injectDataTableSortTrigger = (_owner?: object) => injectHeaderPart('SortTrigger')
export const injectDataTableSortIndicator = (_owner?: object) => injectHeaderPart('SortIndicator')

const sameCheckbox = (a: DataTableCheckboxPart, b: DataTableCheckboxPart) =>
  a.kind === b.kind && a.row === b.row && a.disabled === b.disabled

export function injectDataTableRowCheckbox(owner: Owner): PartHooks {
  const { row, hooks } = cellOf('RowCheckbox')
  const checkbox = computed<DataTableCheckboxPart>(
    () => ({ kind: 'row', row: row(), disabled: owner.disabled() }),
    { equal: sameCheckbox },
  )
  Object.assign(inject(DATA_TABLE_CHECKBOX), { checkbox } satisfies CheckboxContext)
  return hooks
}

export function injectDataTableSelectAllCheckbox(owner: Owner): PartHooks {
  const hooks = injectDataTableKeyed()
  const checkbox = computed<DataTableCheckboxPart>(
    () => ({ kind: 'all', disabled: owner.disabled() }),
    { equal: sameCheckbox },
  )
  Object.assign(inject(DATA_TABLE_CHECKBOX), { checkbox } satisfies CheckboxContext)
  return hooks
}

/** The indicator keeps its element until its exit animation ends. */
export function injectDataTableCheckboxIndicator(owner: Owner): PartHooks {
  const root = injectRoot(dataTablePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const context = inject(DATA_TABLE_CHECKBOX, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: DataTableCheckboxContext is missing. <DataTable.CheckboxIndicator> must be ' +
        'placed within <DataTable.RowCheckbox> or <DataTable.SelectAllCheckbox>.',
    )
  }
  const key = newKey()
  const rendered = injectModel(root, (state, options) => {
    const view = state as DataTableView
    void view.revision
    const info = getDataTableCheckboxInfo(view, options as DataTableOptions, context.checkbox())
    return info.checked || info.indeterminate
  })
  const { mounted, transitionStatus } = useTransitionStatus(
    () => rendered().value,
    () => host,
  )
  return {
    root,
    props: () => ({
      key,
      checkbox: context.checkbox(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

/** The Empty row is no row of the table: its cells take no row state. */
export function injectDataTableEmpty(_owner?: object): PartHooks {
  const root = injectRoot(dataTablePrimitive)
  injectSectionContext('Empty')
  const key = newKey()
  const row = signal<DataTableRowPart>({
    key,
    section: 'body',
    value: undefined,
    disabled: false,
    selectable: false,
    placeholder: true,
  })
  Object.assign(inject(DATA_TABLE_ROW), { row: row.asReadonly() } satisfies RowContext)
  return { root, props: () => ({ key }) }
}
