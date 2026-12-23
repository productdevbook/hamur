import {
  Fragment,
  computed,
  getCurrentInstance,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  useId,
} from 'vue'
import type { ComputedRef, InjectionKey, VNode } from 'vue'
import type {
  ChangeEventDetails,
  DataTableSort,
  DataTableSortDirection,
  TreeRow,
  TreegridLabels,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type {
  TreegridActionDetails,
  TreegridExpandedChangeExtra,
  TreegridHighlightDetails,
  TreegridLoadChildrenOptions,
  TreegridSection,
} from '@hamur/ui-dom/treegrid'
import {
  getTreegridCheckboxInfo,
  getTreegridRows,
  treegridPrimitive,
  treegridTags,
} from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridApi,
  TreegridCheckboxPart,
  TreegridHeaderPart,
  TreegridOptions,
  TreegridRowPart,
  TreegridView,
} from '@hamur/ui-dom/treegrid-primitive'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { useDirection } from '../direction'
import { useTransitionStatus } from '../internals'
import type { TransitionStatus } from '../internals'
import { withProps } from '../listbox/lives'
import { createParts, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { useSelect } from '../primitive-form'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/host'

export type { DataTableSort, DataTableSortDirection, TreeRow, TreegridLabels }

export interface TreegridRootState {
  /** Whether rows can be selected. */
  selectable: boolean
  /** Whether several rows can be selected. */
  multiple: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether there are no rows. */
  empty: boolean
  /** Whether a sort is set. */
  sorted: boolean
}

export interface TreegridRowState {
  /** Whether the row is expanded. */
  expanded: boolean
  /** Whether the row has no children. */
  leaf: boolean
  /** The row's level in the tree, from 1; 0 in the header and footer. */
  level: number
  /** Whether the row is selected. */
  selected: boolean
  /** Whether the row should ignore user interaction. */
  disabled: boolean
  /** Whether focus is on the row or in one of its cells. */
  highlighted: boolean
  /** Whether the row's children are loading. */
  loading: boolean
  /** Whether loading the row's children failed. */
  loadError: boolean
}

export interface TreegridCellState {
  /** Whether the cell's row is selected. */
  selected: boolean
  /** Whether the cell's row is disabled. */
  disabled: boolean
  /** Whether focus is on the cell or inside it. */
  highlighted: boolean
}

export interface TreegridRowHeaderState extends TreegridCellState {
  /** The row's level in the tree, from 1. */
  level: number
}

export interface TreegridRowToggleState {
  /** Whether the row is expanded. */
  expanded: boolean
  /** Whether the row has no children. */
  leaf: boolean
  /** Whether the row's children are loading. */
  loading: boolean
}

export interface TreegridColumnHeaderState {
  /** Whether the header holds a sort trigger. */
  sortable: boolean
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether focus is on the header or inside it. */
  highlighted: boolean
}

export interface TreegridSortTriggerState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface TreegridSortIndicatorState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
}

export interface TreegridCheckboxState {
  /** Whether the checkbox is ticked. */
  checked: boolean
  /** Whether some but not all rows are selected. */
  indeterminate: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface TreegridRowCheckboxState extends TreegridCheckboxState {}
export interface TreegridSelectAllCheckboxState extends TreegridCheckboxState {}
export interface TreegridCheckboxIndicatorState extends TreegridCheckboxState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface TreegridCaptionState {}
export interface TreegridHeaderState {}
export interface TreegridBodyState {}
export interface TreegridFooterState {}
export interface TreegridEmptyState {}

export type TreegridRootChangeEventReason = 'pointer' | 'keyboard'
export type TreegridRootChangeEventDetails = ChangeEventDetails<TreegridRootChangeEventReason>
export type TreegridRootExpandedChangeEventReason = 'pointer' | 'keyboard'
export type TreegridRootExpandedChangeEventDetails =
  ChangeEventDetails<TreegridRootExpandedChangeEventReason> & TreegridExpandedChangeExtra
export type TreegridRootSortChangeEventReason = 'trigger-press'
export type TreegridRootSortChangeEventDetails =
  ChangeEventDetails<TreegridRootSortChangeEventReason>
export type TreegridRootHighlightEventDetails = TreegridHighlightDetails
export type TreegridRowActionDetails = TreegridActionDetails
export type { TreegridLoadChildrenOptions }

export const TreegridRootDataAttributes = {
  selectable: 'data-selectable',
  multiple: 'data-multiple',
  disabled: 'data-disabled',
  empty: 'data-empty',
  sorted: 'data-sorted',
} as const

export const TreegridRowDataAttributes = {
  expanded: 'data-expanded',
  leaf: 'data-leaf',
  level: 'data-level',
  selected: 'data-selected',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
  loading: 'data-loading',
  loadError: 'data-load-error',
} as const

export const TreegridColumnHeaderDataAttributes = {
  sortable: 'data-sortable',
  sortDirection: 'data-sort-direction',
  highlighted: 'data-highlighted',
} as const

export const TreegridCellDataAttributes = {
  selected: 'data-selected',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
} as const

const SectionKey: InjectionKey<TreegridSection> = Symbol('TreegridSection')
const RowKey: InjectionKey<ComputedRef<TreegridRowPart>> = Symbol('TreegridRow')
const HeaderKey: InjectionKey<ComputedRef<TreegridHeaderPart>> = Symbol('TreegridColumnHeader')
const CheckboxKey: InjectionKey<ComputedRef<TreegridCheckboxPart>> = Symbol('TreegridCheckbox')

const missing = (context: string, part: string, within: string) =>
  new Error(
    `Base UI: ${context}Context is missing. <Treegrid.${part}> must be placed within ${within}.`,
  )

/** `inBody`: a row a Virtualizer renders in the Body's place, which is a body row. */
function useSection(part: string, inBody = false): TreegridSection {
  const section = inject(SectionKey, undefined)
  if (section) return section
  if (inBody) return 'body'
  throw missing('TreegridSection', part, '<Treegrid.Header>, <Treegrid.Body> or <Treegrid.Footer>')
}

function useRow(part: string) {
  const row = inject(RowKey, undefined)
  if (!row) throw missing('TreegridRow', part, '<Treegrid.Row>')
  return row
}

function useHeader(part: string) {
  const header = inject(HeaderKey, undefined)
  if (!header) throw missing('TreegridColumnHeader', part, '<Treegrid.ColumnHeader>')
  return header
}

function useCheckbox() {
  const checkbox = inject(CheckboxKey, undefined)
  if (!checkbox) {
    throw new Error(
      'Base UI: TreegridCheckboxContext is missing. <Treegrid.CheckboxIndicator> must be ' +
        'placed within <Treegrid.RowCheckbox> or <Treegrid.SelectAllCheckbox>.',
    )
  }
  return checkbox
}

/** The visible rows, in order: what the Body renders and a Virtualizer windows. */
const useRows = (instance: AnyInstance) =>
  useSelect(instance, (view) =>
    getTreegridRows(view.state as TreegridView, view.options as TreegridOptions),
  )

const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/**
 * The Root shares the visible rows with a Virtualizer among its children as its collection,
 * takes the text direction from `useDirection()`, takes its name from `aria-label` and
 * `aria-labelledby`, renders the status region as its next sibling, calls `api.sync()` after each
 * commit and exposes its element as `$el`. It binds once mounted (`late`).
 */
const treegridRoot: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, _props, attrs, expose) {
    const api = instance.api as unknown as TreegridApi
    const status = usePart(instance, 'status', 'div')
    const rows = useRows(instance)
    const host = computed(() => ({
      collection: rows.value,
      groups: null,
      activeItem: null,
      columns: null,
    }))
    provideVirtualizerHost(
      createVirtualizerHost({
        componentName: 'Treegrid',
        itemAria: 'none',
        layout: 'table',
        registry: api.virtualizer,
        getItemKey,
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
  (section: TreegridSection): PartLife =>
  (instance, props) => {
    const key = useId()
    provide(SectionKey, section)
    const { controller } = instance.api as unknown as TreegridApi
    onUpdated(() => controller.invalidateOrder())
    return { props: withProps(props, { partKey: () => key }) }
  }

/**
 * The Body: its default slot gets `{ rows }`, the visible rows in order; a slot that declares two
 * parameters, or a function among its children, is called for each row in order and renders its
 * `Treegrid.Row`. Other children render as they are.
 */
const bodyLife: PartLife<{}, { default?: (slot: { rows: TreeRow[] }) => VNode[] }> = (
  instance,
  props,
) => {
  const key = useId()
  const vm = getCurrentInstance()!
  provide(SectionKey, 'body')
  const { controller } = instance.api as unknown as TreegridApi
  const rows = useRows(instance)
  onUpdated(() => controller.invalidateOrder())
  const renderRows = (render: (row: TreeRow, index: number) => unknown) => {
    const { itemToStringValue } = instance.options as unknown as TreegridOptions
    return rows.value.map((row, index) =>
      h(
        Fragment,
        { key: itemToStringValue?.(row.value) ?? getVirtualizerValueKey(row.value, index) },
        render(row, index) as VNode[],
      ),
    )
  }
  return {
    props: withProps(props, { partKey: () => key }),
    children: (slot) => {
      const raw = (vm.vnode.children as { default?: (...args: unknown[]) => unknown } | null)
        ?.default
      return (() => {
        if (typeof raw !== 'function') return []
        if (raw.length > 1) return renderRows((row, index) => (slot as Function)(row, index))
        const nodes = raw({ rows: rows.value }) as unknown
        return ([] as unknown[])
          .concat(nodes)
          .flatMap((node) =>
            typeof node === 'function'
              ? renderRows(node as (row: TreeRow, index: number) => unknown)
              : [node],
          )
      }) as never
    },
  }
}

/**
 * A Row: its key, section and visible row (a Virtualizer's row gives the index, the columns it
 * renders, its element props and the ref that measures it), and the row its cells read.
 */
const rowLife: PartLife = (_instance, props, attrs) => {
  const key = useId()
  const outer = inject(SectionKey, undefined)
  const virtual = useVirtualizerItem(() => outer !== 'header' && outer !== 'footer')
  const section = useSection('Row', virtual.channel != null)
  const index = () => (props.index as number | undefined) ?? virtual.channel?.index
  provide(
    RowKey,
    computed<TreegridRowPart>(() => ({
      key,
      section,
      row: props.row as TreeRow | undefined,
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

/** A part placed in a Row: its key and the row it reads. */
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
    computed<TreegridHeaderPart>(() => ({ key, column: props.column as string | undefined })),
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

const rowCheckboxLife: PartLife = (_instance, props) => {
  const row = useRow('RowCheckbox')
  const key = useId()
  provide(
    CheckboxKey,
    computed<TreegridCheckboxPart>(() => ({
      kind: 'row',
      row: row.value,
      disabled: Boolean(props.disabled ?? false),
    })),
  )
  return { props: withProps(props, { partKey: () => key, row: () => row.value }) }
}

const selectAllLife: PartLife = (_instance, props) => {
  const key = useId()
  provide(
    CheckboxKey,
    computed<TreegridCheckboxPart>(() => ({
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
  const revision = useSelect(instance, (view) => view.state.revision)
  const rendered = computed(() => {
    void revision.value
    const info = getTreegridCheckboxInfo(
      instance.state as unknown as TreegridView,
      instance.options as unknown as TreegridOptions,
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

/** The Empty row: no row of the treegrid, so its cells take no row state. */
const emptyLife: PartLife = (_instance, props) => {
  useSection('Empty')
  const key = useId()
  provide(
    RowKey,
    computed<TreegridRowPart>(() => ({ key, section: 'body', placeholder: true })),
  )
  return { props: withProps(props, { partKey: () => key }) }
}

const parts = createParts(treegridPrimitive, treegridTags, treegridRoot, {
  caption: keyed,
  header: sectionLife('header'),
  body: bodyLife,
  footer: sectionLife('footer'),
  row: rowLife,
  columnHeader: columnHeaderLife,
  rowHeader: cellLife('RowHeader'),
  cell: cellLife('Cell'),
  rowToggle: cellLife('RowToggle'),
  sortTrigger: headerPartLife('SortTrigger'),
  sortIndicator: headerPartLife('SortIndicator'),
  rowCheckbox: rowCheckboxLife,
  selectAllCheckbox: selectAllLife,
  checkboxIndicator: indicatorLife,
  empty: emptyLife,
})

/**
 * Groups all parts of the treegrid: a table whose body rows are the visible rows of a tree, with
 * row and cell focus. Renders a `<table>` element, followed by the status region.
 */
export const TreegridRoot = parts.Root

/**
 * The title of the treegrid: it names the table unless `aria-label` or `aria-labelledby` is
 * passed to the root. Place it as the first child of `Treegrid.Root`.
 * Renders a `<caption>` element.
 */
export const TreegridCaption = parts.Caption

/** The header row group: the rows of column headers. Renders a `<thead>` element. */
export const TreegridHeader = parts.Header

/**
 * The body row group. A function child is called for each visible row in order and renders its
 * `Treegrid.Row`; other children (`Treegrid.Empty`, a Virtualizer) render as they are.
 * Renders a `<tbody>` element.
 */
export const TreegridBody = parts.Body

/** The footer row group. Renders a `<tfoot>` element. */
export const TreegridFooter = parts.Footer

/**
 * A row of the treegrid: in the body, one visible row of the tree, which takes focus before its
 * cells; in the header and footer, a row of cells.
 * Renders a `<tr>` element.
 */
export const TreegridRow = parts.Row

/**
 * The header of a column. It carries `aria-sort` while the root's `sort` is on its `column`.
 * Renders a `<th>` element.
 */
export const TreegridColumnHeader = parts.ColumnHeader

/**
 * The cell that names its row and holds its toggle and checkbox. Sets `--treegrid-row-level` to
 * the row's level, for its indentation.
 * Renders a `<th>` element.
 */
export const TreegridRowHeader = parts.RowHeader

/**
 * A data cell of a row: a `gridcell` that takes focus, or whose single control does.
 * Renders a `<td>` element.
 */
export const TreegridCell = parts.Cell

/**
 * Expands and collapses its row without selecting it. Hidden from assistive technology and not
 * focusable: the row's keys do the same. Renders nothing on a leaf unless `keepMounted`.
 * Renders a `<span>` element.
 */
export const TreegridRowToggle = parts.RowToggle

/**
 * The button that sorts its column. Its content is its name. Place it inside a
 * `Treegrid.ColumnHeader` that has a `column`.
 * Renders a `<button>` element.
 */
export const TreegridSortTrigger = parts.SortTrigger

/**
 * Shows the direction of its column's sort; hidden from assistive technology, which reads
 * `aria-sort`. Always rendered. Place it inside a `Treegrid.ColumnHeader`.
 * Renders a `<span>` element.
 */
export const TreegridSortIndicator = parts.SortIndicator

/**
 * The checkbox that selects its row, and with `cascade` its descendants.
 * Renders a `<span>` element.
 */
export const TreegridRowCheckbox = parts.RowCheckbox

/**
 * The checkbox that selects every row, or clears them when all are selected; mixed while some
 * are. Needs a `multiple` treegrid.
 * Renders a `<span>` element.
 */
export const TreegridSelectAllCheckbox = parts.SelectAllCheckbox

/**
 * Shows the tick of a `Treegrid.RowCheckbox` or `Treegrid.SelectAllCheckbox`, rendered while it
 * is checked or mixed.
 * Renders a `<span>` element.
 */
export const TreegridCheckboxIndicator = parts.CheckboxIndicator

/**
 * The row shown while the treegrid has no rows; put a `Treegrid.Cell` with `colSpan` inside.
 * Renders nothing otherwise. Place it inside `Treegrid.Body`.
 * Renders a `<tr>` element.
 */
export const TreegridEmpty = parts.Empty

export const Treegrid: {
  Root: typeof TreegridRoot
  Caption: typeof TreegridCaption
  Header: typeof TreegridHeader
  Body: typeof TreegridBody
  Footer: typeof TreegridFooter
  Row: typeof TreegridRow
  ColumnHeader: typeof TreegridColumnHeader
  RowHeader: typeof TreegridRowHeader
  Cell: typeof TreegridCell
  RowToggle: typeof TreegridRowToggle
  SortTrigger: typeof TreegridSortTrigger
  SortIndicator: typeof TreegridSortIndicator
  RowCheckbox: typeof TreegridRowCheckbox
  SelectAllCheckbox: typeof TreegridSelectAllCheckbox
  CheckboxIndicator: typeof TreegridCheckboxIndicator
  Empty: typeof TreegridEmpty
} = {
  Root: TreegridRoot,
  Caption: TreegridCaption,
  Header: TreegridHeader,
  Body: TreegridBody,
  Footer: TreegridFooter,
  Row: TreegridRow,
  ColumnHeader: TreegridColumnHeader,
  RowHeader: TreegridRowHeader,
  Cell: TreegridCell,
  RowToggle: TreegridRowToggle,
  SortTrigger: TreegridSortTrigger,
  SortIndicator: TreegridSortIndicator,
  RowCheckbox: TreegridRowCheckbox,
  SelectAllCheckbox: TreegridSelectAllCheckbox,
  CheckboxIndicator: TreegridCheckboxIndicator,
  Empty: TreegridEmpty,
}
