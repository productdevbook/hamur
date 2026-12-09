import { computed, inject, onMounted, onUpdated, provide, useId } from 'vue'
import type { ComputedRef, InjectionKey } from 'vue'
import type {
  ChangeEventDetails,
  DataTableLabels,
  DataTableSection,
  DataTableSort,
  DataTableSortDirection,
} from '@hamur/ui-core'
import type { DataTableActionDetails, DataTableHighlightDetails } from '@hamur/ui-dom'
import {
  dataTablePrimitive,
  dataTableTags,
  getDataTableCheckboxInfo,
} from '@hamur/ui-dom/data-table-primitive'
import type {
  DataTableApi,
  DataTableCheckboxPart,
  DataTableHeaderPart,
  DataTableRowPart,
} from '@hamur/ui-dom/data-table-primitive'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { useDirection } from '../direction'
import { useTransitionStatus } from '../internals'
import type { TransitionStatus } from '../internals'
import { withProps } from '../listbox/lives'
import { createParts, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { useSelect } from '../primitive-form'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/host'

export type { DataTableLabels, DataTableSort, DataTableSortDirection }

export interface DataTableRootState {
  /** Whether the table is an interactive grid. */
  grid: boolean
  /** Whether rows can be selected. */
  selectable: boolean
  /** Whether several rows can be selected. */
  multiple: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the body has no rows. */
  empty: boolean
  /** Whether a sort is set. */
  sorted: boolean
}

export interface DataTableRowState {
  /** Whether the row is selected. */
  selected: boolean
  /** Whether the row should ignore user interaction. */
  disabled: boolean
  /** Whether focus is in one of the row's cells (grid mode). */
  highlighted: boolean
}

export interface DataTableCellState {
  /** Whether the cell's row is selected. */
  selected: boolean
  /** Whether the cell's row is disabled. */
  disabled: boolean
  /** Whether focus is on the cell or inside it (grid mode). */
  highlighted: boolean
}
export interface DataTableRowHeaderState extends DataTableCellState {}

export interface DataTableColumnHeaderState {
  /** Whether the header holds a sort trigger. */
  sortable: boolean
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether focus is on the header or inside it (grid mode). */
  highlighted: boolean
}

export interface DataTableSortTriggerState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface DataTableSortIndicatorState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
}

export interface DataTableCheckboxState {
  /** Whether the checkbox is ticked. */
  checked: boolean
  /** Whether some but not all rows are selected (the select-all checkbox only). */
  indeterminate: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface DataTableRowCheckboxState extends DataTableCheckboxState {}
export interface DataTableSelectAllCheckboxState extends DataTableCheckboxState {}
export interface DataTableCheckboxIndicatorState extends DataTableCheckboxState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface DataTableCaptionState {}
export interface DataTableHeaderState {}
export interface DataTableBodyState {}
export interface DataTableFooterState {}
export interface DataTableEmptyState {}

export type DataTableRootChangeEventReason = 'pointer' | 'keyboard'
export type DataTableRootChangeEventDetails = ChangeEventDetails<DataTableRootChangeEventReason>
export type DataTableRootSortChangeEventReason = 'trigger-press'
export type DataTableRootSortChangeEventDetails =
  ChangeEventDetails<DataTableRootSortChangeEventReason>
export type DataTableRootHighlightEventDetails = DataTableHighlightDetails
export type DataTableRowActionDetails = DataTableActionDetails

export const DataTableRootDataAttributes = {
  grid: 'data-grid',
  selectable: 'data-selectable',
  multiple: 'data-multiple',
  disabled: 'data-disabled',
  empty: 'data-empty',
  sorted: 'data-sorted',
} as const

export const DataTableRowDataAttributes = {
  selected: 'data-selected',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
} as const

export const DataTableColumnHeaderDataAttributes = {
  sortable: 'data-sortable',
  sortDirection: 'data-sort-direction',
  highlighted: 'data-highlighted',
} as const

export const DataTableCellDataAttributes = {
  selected: 'data-selected',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
} as const
const SectionKey: InjectionKey<DataTableSection> = Symbol('DataTableSection')
const RowKey: InjectionKey<ComputedRef<DataTableRowPart>> = Symbol('DataTableRow')
const HeaderKey: InjectionKey<ComputedRef<DataTableHeaderPart>> = Symbol('DataTableColumnHeader')
const CheckboxKey: InjectionKey<ComputedRef<DataTableCheckboxPart>> = Symbol('DataTableCheckbox')

const missing = (context: string, part: string, within: string) =>
  new Error(
    `Base UI: ${context}Context is missing. <DataTable.${part}> must be placed within ${within}.`,
  )

/** `inBody`: a row a Virtualizer renders in the Body's place, which is a body row. */
function useSection(part: string, inBody = false): DataTableSection {
  const section = inject(SectionKey, undefined)
  if (section) return section
  if (inBody) return 'body'
  throw missing(
    'DataTableSection',
    part,
    '<DataTable.Header>, <DataTable.Body> or <DataTable.Footer>',
  )
}

function useRow(part: string) {
  const row = inject(RowKey, undefined)
  if (!row) throw missing('DataTableRow', part, '<DataTable.Row>')
  return row
}

function useHeader(part: string) {
  const header = inject(HeaderKey, undefined)
  if (!header) throw missing('DataTableColumnHeader', part, '<DataTable.ColumnHeader>')
  return header
}

function useCheckbox() {
  const checkbox = inject(CheckboxKey, undefined)
  if (!checkbox) {
    throw new Error(
      'Base UI: DataTableCheckboxContext is missing. <DataTable.CheckboxIndicator> must be ' +
        'placed within <DataTable.RowCheckbox> or <DataTable.SelectAllCheckbox>.',
    )
  }
  return checkbox
}

const EMPTY_ROWS: readonly unknown[] = []

/**
 * The Root shares its Virtualizer registry with a `Virtualizer` among its children, takes the
 * text direction from `useDirection()`, takes its name from `aria-label` and `aria-labelledby`,
 * renders the status region as its next sibling, calls `api.sync()` after each commit and exposes
 * its element as `$el`. It binds once mounted (`late`).
 */
const dataTableRoot: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, props, attrs, expose) {
    const api = instance.api as unknown as DataTableApi
    const status = usePart(instance, 'status', 'div')
    const host = computed(() => ({
      collection: (props.rows as readonly unknown[] | undefined) ?? EMPTY_ROWS,
      groups: null,
      activeItem: null,
      columns: null,
    }))
    provideVirtualizerHost(
      createVirtualizerHost({
        componentName: 'DataTable',
        itemAria: 'none',
        layout: 'table',
        registry: api.virtualizer,
      }),
      () => host.value as never,
    )
    onMounted(() => api.sync())
    onUpdated(() => api.sync())
    let table: Element | undefined
    expose({
      get $el() {
        return table ?? null
      },
    })
    return {
      attrs: (rest) => rest,
      props: (own) =>
        withProps(own, {
          ariaLabel: () => attrs['aria-label'],
          ariaLabelledby: () => attrs['aria-labelledby'],
        }),
      element: (element) => void (table = element),
      after: () => [status({}, {})],
    }
  },
}

/** A part with a key of its own. */
const keyed: PartLife = (_instance, props) => {
  const key = useId()
  return { props: withProps(props, { partKey: () => key }) }
}

/** A row group: its Rows are in its section, and the order of the rows is read again after each update. */
const sectionLife =
  (section: DataTableSection): PartLife =>
  (instance, props) => {
    const key = useId()
    provide(SectionKey, section)
    const { controller } = instance.api as unknown as DataTableApi
    onUpdated(() => controller.invalidateOrder())
    return { props: withProps(props, { partKey: () => key }) }
  }

/**
 * A Row: its key, section and index (a Virtualizer's row gives the index, the columns it renders,
 * its element props and the ref that measures it), and the row its cells read.
 */
const rowLife: PartLife = (_instance, props, attrs) => {
  const key = useId()
  const outer = inject(SectionKey, undefined)
  const virtual = useVirtualizerItem(() => outer !== 'header' && outer !== 'footer')
  const section = useSection('Row', virtual.channel != null)
  const index = () => (props.index as number | undefined) ?? virtual.channel?.index
  provide(
    RowKey,
    computed<DataTableRowPart>(() => ({
      key,
      section,
      value: props.value,
      disabled: Boolean(props.disabled ?? false),
      selectable: Boolean(props.selectable ?? true),
      index: index(),
      columnStart: virtual.channel?.props.columnStart,
      columnEnd: virtual.channel?.props.columnEnd,
    })),
  )
  return {
    props: withProps(props, {
      partKey: () => key,
      section: () => section,
      index,
      style: () => {
        const own = props.style
        const virtualStyle = virtual.channel?.elementProps.style
        return virtualStyle && own
          ? (state: unknown) => ({
              ...virtualStyle,
              ...(typeof own === 'function' ? own(state) : (own as object)),
            })
          : (own ?? virtualStyle)
      },
    }),
    get attrs() {
      const { ref: _ref, style: _style, ...rest } = virtual.channel?.elementProps ?? {}
      return { ...rest, ...attrs }
    },
    ref: (element) =>
      (virtual.channel?.elementProps.ref as ((element: Element | null) => void) | undefined)?.(
        element ?? null,
      ),
  }
}

/** A cell part: its key and the row it is placed in. */
const cellLife =
  (part: string): PartLife =>
  (_instance, props) => {
    const row = useRow(part)
    const key = useId()
    return { props: withProps(props, { partKey: () => key, row: () => row.value }) }
  }

/** A ColumnHeader: a cell that gives its SortTrigger and SortIndicator its key and column. */
const columnHeaderLife: PartLife = (_instance, props) => {
  const row = useRow('ColumnHeader')
  const key = useId()
  provide(
    HeaderKey,
    computed<DataTableHeaderPart>(() => ({ key, column: props.column as string | undefined })),
  )
  return { props: withProps(props, { partKey: () => key, row: () => row.value }) }
}

/** A part placed in a ColumnHeader. */
const headerPartLife =
  (part: string): PartLife =>
  (_instance, props) => {
    const header = useHeader(part)
    const key = useId()
    return { props: withProps(props, { partKey: () => key, header: () => header.value }) }
  }

const rowCheckboxLife: PartLife = (_instance, props, attrs) => {
  const row = useRow('RowCheckbox')
  const key = useId()
  provide(
    CheckboxKey,
    computed<DataTableCheckboxPart>(() => ({
      kind: 'row',
      row: row.value,
      disabled: Boolean(props.disabled ?? false),
    })),
  )
  return {
    props: withProps(props, {
      partKey: () => key,
      row: () => row.value,
      id: () => attrs.id,
    }),
  }
}

const selectAllLife: PartLife = (_instance, props) => {
  const key = useId()
  provide(
    CheckboxKey,
    computed<DataTableCheckboxPart>(() => ({
      kind: 'all',
      disabled: Boolean(props.disabled ?? false),
    })),
  )
  return { props: withProps(props, { partKey: () => key }) }
}

/** The indicator: mounted while its checkbox is checked or mixed, and until its exit ends. */
const indicatorLife: PartLife = (instance, props, _attrs, element) => {
  const checkbox = useCheckbox()
  const key = useId()
  const tick = useSelect(instance, (view) => ({
    revision: view.state.revision,
    value: view.state.value,
  }))
  const rendered = computed(() => {
    void tick.value
    const info = getDataTableCheckboxInfo(
      instance.state as never,
      instance.options as never,
      checkbox.value,
    )
    return info.checked || info.indeterminate
  })
  const { mounted, transitionStatus } = useTransitionStatus(
    () => rendered.value,
    () => (element() as HTMLElement | undefined) ?? null,
  )
  return {
    props: withProps(props, {
      partKey: () => key,
      checkbox: () => checkbox.value,
      keepMounted: () => Boolean(props.keepMounted) || mounted.value,
      transitionStatus: () => transitionStatus.value,
    }),
  }
}

/** The Empty row: no row of the table, so its cells take no row state. */
const emptyLife: PartLife = (_instance, props) => {
  useSection('Empty')
  const key = useId()
  provide(
    RowKey,
    computed<DataTableRowPart>(() => ({
      key,
      section: 'body',
      value: undefined,
      disabled: false,
      selectable: false,
      placeholder: true,
    })),
  )
  return { props: withProps(props, { partKey: () => key }) }
}

const parts = createParts(dataTablePrimitive, dataTableTags, dataTableRoot, {
  caption: keyed,
  header: sectionLife('header'),
  body: sectionLife('body'),
  footer: sectionLife('footer'),
  row: rowLife,
  columnHeader: columnHeaderLife,
  rowHeader: cellLife('RowHeader'),
  cell: cellLife('Cell'),
  sortTrigger: headerPartLife('SortTrigger'),
  sortIndicator: headerPartLife('SortIndicator'),
  rowCheckbox: rowCheckboxLife,
  selectAllCheckbox: selectAllLife,
  checkboxIndicator: indicatorLife,
  empty: emptyLife,
})

/**
 * Groups all parts of the data table: a native table, or with `grid` an interactive grid with
 * cell focus. Renders a `<table>` element, followed by the status region.
 */
export const DataTableRoot = parts.Root

/**
 * The title of the table: it names the table unless `aria-label` or `aria-labelledby` is passed
 * to the root. Place it as the first child of `DataTable.Root`.
 * Renders a `<caption>` element.
 */
export const DataTableCaption = parts.Caption

/** The header row group: the rows of column headers. Renders a `<thead>` element. */
export const DataTableHeader = parts.Header

/**
 * The body row group: the data rows, and `DataTable.Empty` while there are none.
 * Renders a `<tbody>` element.
 */
export const DataTableBody = parts.Body

/** The footer row group. Renders a `<tfoot>` element. */
export const DataTableFooter = parts.Footer

/**
 * A row of the table, in its header, body or footer.
 * Renders a `<tr>` element.
 */
export const DataTableRow = parts.Row

/**
 * The header of a column. It carries `aria-sort` while the root's `sort` is on its `column`,
 * whatever set the sort.
 * Renders a `<th>` element.
 */
export const DataTableColumnHeader = parts.ColumnHeader

/**
 * The cell that names its row: the row's checkbox, its grid row and the announcements read it.
 * Renders a `<th>` element.
 */
export const DataTableRowHeader = parts.RowHeader

/**
 * A data cell of a row; a `gridcell` in grid mode.
 * Renders a `<td>` element.
 */
export const DataTableCell = parts.Cell

/**
 * The button that sorts its column. Its content is its name. Place it inside a
 * `DataTable.ColumnHeader` that has a `column`.
 * Renders a `<button>` element.
 */
export const DataTableSortTrigger = parts.SortTrigger

/**
 * Shows the direction of its column's sort; hidden from assistive technology, which reads
 * `aria-sort`. Always rendered. Place it inside a `DataTable.ColumnHeader`.
 * Renders a `<span>` element.
 */
export const DataTableSortIndicator = parts.SortIndicator

/**
 * The checkbox that selects its row. Named "Select" plus the row's `DataTable.RowHeader`.
 * A press or Space toggles the row; with Shift it selects the range from the last toggled row.
 * Renders a `<span>` element.
 */
export const DataTableRowCheckbox = parts.RowCheckbox

/**
 * The checkbox that selects every row, or clears them when all are selected; mixed while some
 * are. Disabled rows keep their state. Needs a `multiple` table.
 * Renders a `<span>` element.
 */
export const DataTableSelectAllCheckbox = parts.SelectAllCheckbox

/**
 * Shows the tick of a `DataTable.RowCheckbox` or `DataTable.SelectAllCheckbox`, rendered while
 * it is checked or mixed.
 * Renders a `<span>` element.
 */
export const DataTableCheckboxIndicator = parts.CheckboxIndicator

/**
 * The row shown while the body has no rows; put a `DataTable.Cell` with `colSpan` inside.
 * It is not a grid row: arrows skip it, and its controls are reached by Tab. Renders nothing
 * otherwise. Place it inside `DataTable.Body`.
 * Renders a `<tr>` element.
 */
export const DataTableEmpty = parts.Empty

export const DataTable: {
  Root: typeof DataTableRoot
  Caption: typeof DataTableCaption
  Header: typeof DataTableHeader
  Body: typeof DataTableBody
  Footer: typeof DataTableFooter
  Row: typeof DataTableRow
  ColumnHeader: typeof DataTableColumnHeader
  RowHeader: typeof DataTableRowHeader
  Cell: typeof DataTableCell
  SortTrigger: typeof DataTableSortTrigger
  SortIndicator: typeof DataTableSortIndicator
  RowCheckbox: typeof DataTableRowCheckbox
  SelectAllCheckbox: typeof DataTableSelectAllCheckbox
  CheckboxIndicator: typeof DataTableCheckboxIndicator
  Empty: typeof DataTableEmpty
} = {
  Root: DataTableRoot,
  Caption: DataTableCaption,
  Header: DataTableHeader,
  Body: DataTableBody,
  Footer: DataTableFooter,
  Row: DataTableRow,
  ColumnHeader: DataTableColumnHeader,
  RowHeader: DataTableRowHeader,
  Cell: DataTableCell,
  SortTrigger: DataTableSortTrigger,
  SortIndicator: DataTableSortIndicator,
  RowCheckbox: DataTableRowCheckbox,
  SelectAllCheckbox: DataTableSelectAllCheckbox,
  CheckboxIndicator: DataTableCheckboxIndicator,
  Empty: DataTableEmpty,
}
