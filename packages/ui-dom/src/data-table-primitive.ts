import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  defaultItemEquality,
  getDataTableLabels,
  getDataTableSortDirection,
  styleToString,
} from '@hamur/ui-core'
import type {
  DataTableLabels,
  DataTableSection,
  DataTableSort,
  DataTableSortDirection,
  ItemEqualityComparer,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import {
  DataTableController,
  DataTableNameCheck,
  getDataTableRowCells,
  checkDataTableCell,
  checkDataTableProps,
  checkDataTableRow,
  checkDataTableSelectAll,
  checkDataTableSortTrigger,
  createDataTableChangeDetails,
  createDataTableSortChangeDetails,
} from './data-table'
import type {
  DataTableActionDetails,
  DataTableCheckboxInfo,
  DataTableCommitReason,
  DataTableControllerParams,
  DataTableHighlightDetails,
  DataTableRowInfo,
  DataTableRowMeta,
} from './data-table'
import { eventAt } from './event-at'
import { keysAfterRows } from './keys-after-rows'
import { LiveStatus } from './live-status'
import { createVirtualizerRegistry, withVirtualizerHighlight } from './virtualizer-host'
import type { VirtualizerRegistry } from './virtualizer-host'
const dataTableOptions = /* @__PURE__ */ defineOptions({
  grid: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the table is an interactive grid: `role="grid"`, cell focus, the grid keys and one tab stop. A native table otherwise.',
  }),
  sort: /* @__PURE__ */ opt.value<DataTableSort, typeof REASONS.triggerPress>({
    controlled: true,
    reasons: [REASONS.triggerPress],
    doc: 'The current sort: a column and its direction, or `null`. Use when controlled.',
  }),
  allowUnsorted: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the sort cycle returns to unsorted after the second direction.',
  }),
  value: /* @__PURE__ */ opt.value<unknown, typeof REASONS.pointer | typeof REASONS.keyboard>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard],
    doc: 'The selected rows. Use when controlled.\nAn array when `multiple` is `true`.',
  }),
  selectable: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether rows can be selected at all.',
  }),
  multiple: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether several rows can be selected.',
  }),
  disallowEmptySelection: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the gesture that would clear the last selected row is refused.',
  }),
  selectOnPress: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether a press on a selectable row outside its controls selects it.',
  }),
  isRowEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to determine if a row value matches a selected value.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  rows: /* @__PURE__ */ opt.value<readonly unknown[]>({
    doc: "Every body row's value in order, rendered or not.",
  }),
  virtualized: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the app renders only some body rows (a virtualizer), each with its `index`.',
  }),
  isRowDisabled: /* @__PURE__ */ opt.callback<(row: any) => boolean>({
    doc: 'Whether a value of `rows` is disabled, for rows that are not rendered.',
  }),
  onRowHighlighted: /* @__PURE__ */ opt.callback<
    (row: unknown, eventDetails: DataTableHighlightDetails) => void
  >({ doc: 'Virtualized grid only: called when a key targets a row that is not rendered.' }),
  columnCount: /* @__PURE__ */ opt.number({
    doc: 'The number of columns the table has, rendered or not.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<DataTableLabels> | undefined>({
    doc: 'The texts of the status region and the checkboxes.',
  }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export type DataTableOptions = ResolvedOptions<typeof dataTableOptions>

/**
 * A row as the parts inside it read it: its key, its section and its own props. The renderer gives
 * each part placed in a Row (or in the Empty row, `placeholder`) this object as its `row` prop.
 */
export interface DataTableRowPart {
  readonly key: string
  readonly section: DataTableSection
  readonly value: unknown
  readonly disabled: boolean
  readonly selectable: boolean
  readonly index?: number | undefined
  /** The rendered columns of a column-windowed Virtualizer row: the start, inclusive. */
  readonly columnStart?: number | undefined
  /** The end of the rendered columns, exclusive. */
  readonly columnEnd?: number | undefined
  /** The Empty row: no row of the table, so its cells take no row state. */
  readonly placeholder?: boolean | undefined
}

/** A ColumnHeader as its SortTrigger and SortIndicator read it. */
export interface DataTableHeaderPart {
  readonly key: string
  readonly column: string | undefined
}

/** A RowCheckbox (`row`) or the SelectAllCheckbox (`all`), as its CheckboxIndicator reads it. */
export interface DataTableCheckboxPart {
  readonly kind: 'row' | 'all'
  readonly row?: DataTableRowPart | undefined
  /** The checkbox's own `disabled`. */
  readonly disabled: boolean
}

/** The elements of the parts the controller and the attributes read, by their owner's key. */
export interface DataTableParts {
  rows: Map<string, HTMLElement>
  cells: Map<string, HTMLElement>
  rowHeaders: Map<string, HTMLElement>
  checkboxes: Map<string, number>
  triggers: Map<string, HTMLElement>
  selectAlls: Set<string>
  captionId: string | undefined
}

export interface DataTableBox {
  controller: DataTableController | undefined
  view: () => { state: DataTableView; options: DataTableOptions }
  live: boolean
  parts: DataTableParts
  registry: VirtualizerRegistry | undefined
  /** The empty selection, fixed by the first `multiple`. */
  empty: unknown
  checks: Map<string, () => void>
  /** The Root part's `aria-label` and `aria-labelledby`, for the name check. */
  rootProps: (() => { 'aria-label'?: string; 'aria-labelledby'?: string }) | undefined
  commit: ((next: unknown, reason: DataTableCommitReason, event: Event) => boolean) | undefined
  commitSort: ((next: DataTableSort, event: Event) => boolean) | undefined
  /** Raises the parts' revision; `release` for a part that let go of its element. */
  bump: ((release?: boolean) => void) | undefined
  /** The keys of the row and the cell that hold the tab stop before the Root is bound. */
  firstStop: { row: string | undefined; cell: string | undefined }
}

/** The state as the attributes read it. */
export interface DataTableView {
  readonly value: unknown
  readonly sort: DataTableSort | undefined
  /** Raised each time the controller's state or the mounted parts change. */
  readonly revision: number
  /** Whether the Root is bound: before it, the body is never empty (the server's markup). */
  readonly mounted: boolean
  /** Whether an enabled Virtualizer is registered with the table. */
  readonly hostActive: boolean
  readonly box: DataTableBox
}

export interface DataTableApi {
  readonly controller: DataTableController
  /** The table's Virtualizer registry, which a renderer's Virtualizer host channel shares. */
  readonly virtualizer: VirtualizerRegistry
  /**
   * Call after every commit of the Root: the sort announcement, the grid mode's listeners, the row
   * order (rows a sort moved) and the development checks.
   */
  sync(): void
  attachRoot(element: HTMLElement, part: PartContext): () => void
}

const labelCache = new WeakMap<object, DataTableLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getDataTableLabels(undefined)
const labelsOf = (options: DataTableOptions) => {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let merged = labelCache.get(labels)
  if (!merged) labelCache.set(labels, (merged = getDataTableLabels(labels)))
  return merged
}

const selectionOf = (state: DataTableView, options: DataTableOptions) => {
  if (state.value != null) return state.value
  const { box } = state
  if (box.empty === undefined) box.empty = options.multiple ? [] : null
  return box.empty
}
const sortOf = (state: DataTableView): DataTableSort => state.sort ?? null
const isVirtualized = (state: DataTableView, options: DataTableOptions) =>
  options.virtualized || state.hostActive
/** The `aria-colcount` and the columns `aria-colindex` counts in. */
const columnCountOf = (state: DataTableView, options: DataTableOptions) =>
  options.columnCount ?? (state.hostActive ? state.box.registry?.get()?.columnCount : undefined)

function paramsOf(box: DataTableBox): DataTableControllerParams {
  const { state, options } = box.view()
  return {
    grid: options.grid,
    selectable: options.selectable,
    multiple: options.multiple,
    disallowEmptySelection: options.disallowEmptySelection,
    selectOnPress: options.selectOnPress,
    disabled: options.disabled,
    direction: options.direction,
    allowUnsorted: options.allowUnsorted,
    isRowEqualToValue: options.isRowEqualToValue ?? defaultItemEquality,
    rows: options.rows,
    virtualized: isVirtualized(state, options),
    isRowDisabled: options.isRowDisabled,
    labels: labelsOf(options),
    onRowHighlighted: box.registry
      ? withVirtualizerHighlight(box.registry, options.onRowHighlighted)
      : options.onRowHighlighted,
    getColumnCount: () => {
      const current = box.view().options
      return current.columnCount ?? box.registry?.get()?.columnCount
    },
    getValue: () => {
      const current = box.view()
      return selectionOf(current.state, current.options)
    },
    commit: (next, reason, event) => box.commit?.(next, reason, event) ?? false,
    getSort: () => sortOf(box.view().state),
    commitSort: (next, event) => box.commitSort?.(next, event) ?? false,
  }
}

/**
 * The instance's controller, made with its state so the server renders its first state too. Reads
 * what the controller's answers depend on, so a part re-renders when one changes.
 */
function controllerOf(state: DataTableView, options: DataTableOptions) {
  void [state.revision, state.value, state.sort, state.hostActive, state.mounted]
  void [options.grid, options.selectable, options.multiple, options.disabled, options.rows]
  void [options.virtualized, options.isRowDisabled, options.isRowEqualToValue]
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new DataTableController(() => paramsOf(box))
  return box.controller
}

const NO_ROW: DataTableRowPart = {
  key: '',
  section: 'body',
  value: undefined,
  disabled: false,
  selectable: false,
  placeholder: true,
}
const NO_ROW_INFO: DataTableRowInfo = {
  selectable: false,
  selected: false,
  disabled: false,
  highlighted: false,
  rowIndex: undefined,
}

/** What a Row and the cells inside it render: the controller's answer for the row. */
export function getDataTableRowPartInfo(
  state: DataTableView,
  options: DataTableOptions,
  row: DataTableRowPart | undefined,
): DataTableRowInfo {
  const current = row ?? NO_ROW
  const controller = controllerOf(state, options)
  if (current.placeholder) return NO_ROW_INFO
  return controller.getRowInfo(state.box.parts.rows.get(current.key) ?? null, current)
}

const rowInfoOf = getDataTableRowPartInfo

const cellInfoOf = (state: DataTableView, options: DataTableOptions, key: unknown) =>
  controllerOf(state, options).getCellInfo(state.box.parts.cells.get(String(key)) ?? null)

/** What a checkbox and its CheckboxIndicator render. */
export function getDataTableCheckboxInfo(
  state: DataTableView,
  options: DataTableOptions,
  checkbox: DataTableCheckboxPart | undefined,
): DataTableCheckboxInfo {
  const controller = controllerOf(state, options)
  const disabled = checkbox?.disabled ?? false
  if (checkbox?.kind === 'all') return controller.getSelectAllInfo(disabled)
  const row = checkbox?.row ?? NO_ROW
  return controller.getRowCheckboxInfo(
    { value: row.value, disabled: row.disabled, selectable: row.selectable },
    disabled,
  )
}

/** Whether the body has no rows (the Empty part is present). */
export const isDataTableEmpty = (state: DataTableView, options: DataTableOptions) =>
  controllerOf(state, options).isEmpty(state.mounted)

/** The direction a ColumnHeader's column is sorted in, `null` when it is not. */
export const getDataTableColumnSort = (state: DataTableView, column: string | undefined) =>
  getDataTableSortDirection(sortOf(state), column)

const partsOf = (state: DataTableView) => {
  void state.revision
  return state.box.parts
}

const flag = (value: unknown) => (value ? '' : undefined)

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

/** The part's key: a Root holds any number of sections, rows, cells and the parts inside them. */
const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })
/** The row a part is placed in, from the renderer. */
const rowProp = () => /* @__PURE__ */ opt.value<DataTableRowPart | undefined>({ internal: true })
/** The ColumnHeader a part is placed in, from the renderer. */
const headerProp = () =>
  /* @__PURE__ */ opt.value<DataTableHeaderPart | undefined>({ internal: true })

type CellProps = {
  key?: string
  row?: DataTableRowPart | undefined
  columnIndex?: number | undefined
  column?: string | undefined
  label?: string | undefined
  id?: string | undefined
}

const RELEASES_PER_TASK = 20

/** Keeps a part's element by its owner's key and bumps; returns the release. */
function keep(state: DataTableView, map: Map<string, HTMLElement>, key: string, el: HTMLElement) {
  map.set(key, el)
  state.box.bump?.()
  return () => {
    if (map.get(key) === el) {
      map.delete(key)
      state.box.bump?.(true)
    }
  }
}

const apis = new WeakMap<AnyInstance, DataTableApi>()
const apiOf = (part: { api: unknown }) => part.api as DataTableApi

/** The cell of `node`: the nearest element bound as a cell part. */
function cellOf(cells: Set<HTMLElement>, node: Node | null, root: Element) {
  for (let current = node; current && current !== root; current = current.parentNode) {
    if (cells.has(current as HTMLElement)) return current as HTMLElement
  }
  return undefined
}

function createApi(context: Context<any, any>): DataTableApi {
  const state = () => context.state as DataTableView
  const options = () => context.options as DataTableOptions
  const box = state().box
  const virtualizer = (box.registry ??= createVirtualizerRegistry())
  box.view = () => ({ state: state(), options: options() })
  box.live = true
  let seen = -1
  let raised = 0
  let queued = false
  const raise = () => {
    queued = false
    seen = box.controller?.changes ?? -1
    context.set('revision', state().revision + 1)
  }
  // Every raise evaluates every part: past the first bump of a task (a table's first render binds
  // a part per cell, over as many microtasks as the renderer flushes in), the rest wait for one
  // raise, at the Root's next `sync()` (in the renderer's commit) or a microtask later. A release
  // raises at once up to twenty a task: a removed row's cells give the tab stop away before the
  // renderer's next flush.
  const flush = () => {
    if (queued && !context.instance.destroyed) raise()
  }
  box.bump = (release) => {
    if (raised++ === 0) setTimeout(() => (raised = 0))
    if (raised === 1 || (release && raised <= RELEASES_PER_TASK)) return raise()
    if (queued) return
    queued = true
    queueMicrotask(flush)
  }
  const change = context.change as (key: string, value: unknown, init: object) => boolean
  box.commit = (next, reason, event) => {
    const details = createDataTableChangeDetails(reason, event)
    change('value', next, { reason: details.reason, event, shared: details })
    return !details.isCanceled
  }
  box.commitSort = (next, event) => {
    const details = createDataTableSortChangeDetails(event)
    change('sort', next, { reason: details.reason, event, shared: details })
    return !details.isCanceled
  }
  const controller = controllerOf(state(), options())
  // The registry and the measures notify a microtask later: a part bound since already rendered
  // them. The controller coalesces its own notifications, so they raise at once.
  context.own(controller.subscribe(() => controller.changes !== seen && raise()))
  const syncHost = () => {
    context.set('hostActive', virtualizer.isActive())
    raise()
  }
  context.own(virtualizer.subscribe(syncHost))
  if (virtualizer.isActive()) syncHost()
  const nameCheck = new DataTableNameCheck()
  // A renderer that destroys the instance and keeps it again (StrictMode) builds the api again.
  context.own(() => {
    nameCheck.dispose()
    apis.delete(context.instance)
  })
  let name: unknown = null
  let props: unknown[] = []
  return {
    controller,
    virtualizer,
    sync() {
      flush()
      const current = options()
      controller.invalidateOrder()
      const next = [isVirtualized(state(), current), current.rows]
      if (!next.every((entry, index) => Object.is(entry, props[index]))) {
        props = next
        checkDataTableProps({ virtualized: next[0] as boolean, rows: current.rows })
      }
      const own = box.rootProps?.()
      const accessible =
        own?.['aria-labelledby'] ?? own?.['aria-label'] ?? box.parts.captionId ?? undefined
      if (name === null || accessible !== name) {
        name = accessible
        nameCheck.check(accessible)
      }
      for (const check of box.checks.values()) check()
      controller.checkTable()
    },
    attachRoot(element, part) {
      box.rootProps = () => part.props as ReturnType<NonNullable<DataTableBox['rootProps']>>
      controller.setRootElement(element)
      context.set('mounted', true)
      controller.syncSort(sortOf(state()))
      const { instance } = context
      let grid = options().grid
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        void [(view.state as DataTableView).sort, (view.options as DataTableOptions).grid]
        // A controlled sort is written while the renderer renders: announce it after.
        queueMicrotask(() => {
          if (instance.destroyed) return
          if (options().grid !== grid) {
            grid = options().grid
            controller.syncMode()
          }
          controller.syncSort(sortOf(state()))
        })
      })
      const stopCells = watchCells(element, box, controller)
      return () => {
        stop()
        stopCells?.()
        box.rootProps = undefined
        controller.setRootElement(null)
        controller.dispose()
      }
    },
  }
}

/** Measures the cells of the bound table again when their content or a control in it changes. */
function watchCells(el: HTMLElement, box: DataTableBox, controller: DataTableController) {
  const win = ownerWindow(el)
  if (typeof win.MutationObserver !== 'function') return undefined
  const observer = new win.MutationObserver((records) => {
    const cells = new Set(box.parts.cells.values())
    const touched = new Set<HTMLElement>()
    for (const record of records) {
      const cell = cellOf(cells, record.target, el)
      if (cell) touched.add(cell)
    }
    for (const cell of touched) controller.cellChanged(cell)
  })
  observer.observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['tabindex', 'disabled', 'hidden', 'inert', 'contenteditable', 'href', 'type'],
  })
  return () => observer.disconnect()
}

/**
 * Whether a cell holds the grid's tab stop before the Root is bound, when no cell is measured yet
 * (the server's markup and the render that hydrates it): the first cell, in render order, of the
 * first selected body row, else of the first body row, where the controller puts it once bound.
 */
function isFirstTabStop(state: DataTableView, options: DataTableOptions, props: CellProps) {
  const { row } = props
  if (!options.grid || options.disabled || !row || row.placeholder || row.section !== 'body') {
    return false
  }
  const stop = state.box.firstStop
  if (stop.row === undefined) {
    const selection = options.selectable ? selectionOf(state, options) : null
    const selected = Array.isArray(selection) ? selection.length > 0 : selection != null
    if (selected && !rowInfoOf(state, options, row).selected) return false
    stop.row = row.key
  }
  if (stop.row !== row.key) return false
  stop.cell ??= String(props.key)
  return stop.cell === String(props.key)
}

/** The attributes and binding of the three cell parts: their role, column, tab stop and state. */
function cellSlot(kind: 'cell' | 'rowheader' | 'columnheader') {
  return {
    attrs: {
      role: (_: unknown, options: DataTableOptions) =>
        kind === 'cell' && options.grid ? 'gridcell' : kind,
      'aria-colindex': (state: DataTableView, options: DataTableOptions, props: CellProps) =>
        columnCountOf(state, options) != null && props.columnIndex != null
          ? String(props.columnIndex + 1)
          : undefined,
      tabindex: (state: DataTableView, options: DataTableOptions, props: CellProps) => {
        if (!state.mounted) return isFirstTabStop(state, options, props) ? '0' : undefined
        const info = cellInfoOf(state, options, props.key)
        return options.grid && info.focusable ? (info.tabStop ? '0' : '-1') : undefined
      },
      'data-highlighted': (state: DataTableView, options: DataTableOptions, props: CellProps) =>
        flag(cellInfoOf(state, options, props.key).highlighted),
    },
    bind: (el: Element, part: PartContext) => {
      const element = el as HTMLElement
      const view = part.state as DataTableView
      const { controller } = apiOf(part)
      const props = () => part.props as CellProps
      const key = String(props().key)
      controller.cellChanged(element)
      const release = keep(view, view.box.parts.cells, key, element)
      const check = () =>
        checkDataTableCell(
          columnCountOf(part.state as DataTableView, part.options as DataTableOptions),
          props().columnIndex,
        )
      view.box.checks.set(key, check)
      queueMicrotask(check)
      const stop = part.watchProps?.(() => {
        const changes = controller.changes
        controller.cellChanged(element)
        if (controller.changes !== changes) view.box.bump?.()
      })
      return () => {
        stop?.()
        view.box.checks.delete(key)
        release()
        controller.cellRemoved(element)
      }
    },
  }
}

/** Whether a cell of a column-windowed row is outside the rendered columns (and not focused). */
const isWindowedOut = (state: DataTableView, options: DataTableOptions, props: CellProps) => {
  const row = props.row
  if (!row || row.columnStart == null || row.columnEnd == null || props.columnIndex == null) {
    return false
  }
  return (
    (props.columnIndex < row.columnStart || props.columnIndex >= row.columnEnd) &&
    !cellInfoOf(state, options, props.key).highlighted
  )
}

const rowCellAttrs = {
  'data-selected': (state: DataTableView, options: DataTableOptions, props: CellProps) =>
    flag(rowInfoOf(state, options, props.row).selected),
  'data-disabled': (state: DataTableView, options: DataTableOptions, props: CellProps) =>
    flag(rowInfoOf(state, options, props.row).disabled),
}

const rowCellState = (state: DataTableView, options: DataTableOptions, props: CellProps) => {
  const info = rowInfoOf(state, options, props.row)
  return {
    selected: info.selected,
    disabled: info.disabled,
    highlighted: cellInfoOf(state, options, props.key).highlighted,
  }
}

type CheckboxProps = {
  key?: string
  row?: DataTableRowPart | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  id?: string | undefined
}

const checkboxOf = (kind: 'row' | 'all', props: CheckboxProps): DataTableCheckboxPart => ({
  kind,
  row: props.row,
  disabled: props.disabled ?? false,
})

/** The attributes, keys and press of the two checkboxes. */
function checkboxSlot(kind: 'row' | 'all', defaults: { disabled: boolean; nativeButton: boolean }) {
  const info = (state: DataTableView, options: DataTableOptions, props: CheckboxProps) =>
    getDataTableCheckboxInfo(state, options, checkboxOf(kind, props))
  const press = (part: PartContext, event: Event, reason: DataTableCommitReason) => {
    const { controller } = apiOf(part)
    if (kind === 'all') {
      controller.onSelectAllPress(event, reason)
      return
    }
    const row = (part.props as CheckboxProps).row
    const view = part.state as DataTableView
    controller.onRowCheckboxPress(
      row ? (view.box.parts.rows.get(row.key) ?? null) : null,
      event,
      reason,
    )
  }
  const nativeOf = (props: CheckboxProps) => props.nativeButton ?? defaults.nativeButton
  return {
    props: {
      key: keyProp(),
      row: rowProp(),
      disabled: /* @__PURE__ */ opt.boolean({
        default: defaults.disabled,
        doc: 'Whether the component should ignore user interaction.',
      }),
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: defaults.nativeButton,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
    },
    attrs: {
      role: 'checkbox',
      type: (_: unknown, __: unknown, props: CheckboxProps) =>
        nativeOf(props) ? 'button' : undefined,
      'aria-checked': (state: DataTableView, options: DataTableOptions, props: CheckboxProps) => {
        const current = info(state, options, props)
        return current.indeterminate ? 'mixed' : String(current.checked)
      },
      'aria-disabled': (state: DataTableView, options: DataTableOptions, props: CheckboxProps) =>
        info(state, options, props).disabled ? 'true' : undefined,
      'aria-label': (_: unknown, options: DataTableOptions) =>
        kind === 'all' ? labelsOf(options).selectAll : labelsOf(options).selectRow,
      tabindex: '0',
      'data-checked': (state: DataTableView, options: DataTableOptions, props: CheckboxProps) => {
        const current = info(state, options, props)
        return flag(!current.indeterminate && current.checked)
      },
      'data-unchecked': (state: DataTableView, options: DataTableOptions, props: CheckboxProps) => {
        const current = info(state, options, props)
        return flag(!current.indeterminate && !current.checked)
      },
      'data-indeterminate': (
        state: DataTableView,
        options: DataTableOptions,
        props: CheckboxProps,
      ) => flag(info(state, options, props).indeterminate),
      'data-disabled': (state: DataTableView, options: DataTableOptions, props: CheckboxProps) =>
        flag(info(state, options, props).disabled),
    },
    on: {
      click: (event: Event, part: PartContext) => {
        const props = part.props as CheckboxProps
        if (info(part.state as DataTableView, part.options as DataTableOptions, props).disabled) {
          return
        }
        const native = nativeOf(props)
        press(part, event, (event as MouseEvent).detail === 0 && native ? 'keyboard' : 'pointer')
      },
      keydown: (event: Event, part: PartContext) => {
        const key = event as KeyboardEvent
        const props = part.props as CheckboxProps
        if (nativeOf(props) || key.key !== ' ' || key.ctrlKey || key.metaKey || key.altKey) {
          return
        }
        event.preventDefault()
        if (!info(part.state as DataTableView, part.options as DataTableOptions, props).disabled) {
          press(part, event, 'keyboard')
        }
      },
    },
    state: (state: DataTableView, options: DataTableOptions, props: CheckboxProps) => {
      const current = info(state, options, props)
      return {
        checked: current.checked,
        indeterminate: current.indeterminate,
        disabled: current.disabled,
      }
    },
  }
}

const ROW_CHECKBOX = /* @__PURE__ */ checkboxSlot('row', {
  disabled: false,
  nativeButton: false,
} as const)
const SELECT_ALL_CHECKBOX = /* @__PURE__ */ checkboxSlot('all', {
  disabled: false,
  nativeButton: false,
} as const)
const CELL = /* @__PURE__ */ cellSlot('cell')
const ROW_HEADER = /* @__PURE__ */ cellSlot('rowheader')
const COLUMN_HEADER = /* @__PURE__ */ cellSlot('columnheader')

/**
 * Data Table as a primitive (01 · The primitive): the Root is the `<table>` (a native table, or
 * with `grid` an interactive grid), with its Caption, the keyed Header, Body and Footer sections,
 * the keyed Rows and the cells inside them (ColumnHeader, RowHeader, Cell), a ColumnHeader's
 * SortTrigger and SortIndicator, a Row's RowCheckbox, the SelectAllCheckbox, their
 * CheckboxIndicator, the Empty row while the body has none, and the status region after the Root.
 * `DataTableController` is its runtime, one per instance, made with the state so the server
 * renders from the options alone: the Root's `bind` gives it the element, the Rows register with
 * it on theirs and the cells are measured on theirs and when their content changes. A part placed
 * in a Row gets the Row's `DataTableRowPart` as its `row` prop from the renderer, a part placed in
 * a ColumnHeader its `DataTableHeaderPart` as `header`, a CheckboxIndicator its checkbox's
 * `DataTableCheckboxPart` as `checkbox`. The api's `virtualizer` is the registry a renderer's
 * Virtualizer host channel shares, and its `sync` runs after every commit of the Root.
 */
export const dataTablePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'data-table',
  options: dataTableOptions,
  uses: [
    keysAfterRows,
    /* @__PURE__ */ pressable({
      slot: 'sortTrigger',
      disabled: (_: unknown, options: DataTableOptions, props: { disabled?: boolean }) =>
        Boolean(props.disabled) || options.disabled,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    }),
  ],
  state: () => ({
    revision: 0,
    mounted: false,
    hostActive: false,
    box: {
      controller: undefined,
      view: undefined as never,
      live: false,
      parts: {
        rows: new Map(),
        cells: new Map(),
        rowHeaders: new Map(),
        checkboxes: new Map(),
        triggers: new Map(),
        selectAlls: new Set(),
        captionId: undefined,
      },
      registry: undefined,
      empty: undefined,
      checks: new Map(),
      rootProps: undefined,
      commit: undefined,
      commitSort: undefined,
      bump: undefined,
      firstStop: { row: undefined, cell: undefined },
    } as DataTableBox,
  }),
  api: (context) => {
    let api = apis.get(context.instance)
    if (!api) {
      api = createApi(context as never)
      apis.set(context.instance, api)
    }
    return api
  },
  slots: (slot) => ({
    root: slot({
      props: {
        /** The Root's name: an author's name keeps the Caption from labelling the table. */
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: (_, options) => (options.grid ? 'grid' : 'table'),
        'aria-multiselectable': (_, options) =>
          options.grid && options.selectable && options.multiple ? 'true' : undefined,
        'aria-disabled': (_, options) => (options.grid && options.disabled ? 'true' : undefined),
        'aria-rowcount': (state, options) => {
          const count = controllerOf(state as DataTableView, options).getRowCount()
          return count === undefined ? undefined : String(count)
        },
        'aria-colcount': (state, options) => {
          const count = columnCountOf(state as DataTableView, options)
          return count == null ? undefined : String(count)
        },
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': (state, _, props) =>
          props['aria-labelledby'] ??
          (props['aria-label'] ? undefined : partsOf(state as DataTableView).captionId),
        'data-grid': (_, options) => flag(options.grid),
        'data-selectable': (_, options) => flag(options.selectable),
        'data-multiple': (_, options) => flag(options.multiple),
        'data-disabled': (_, options) => flag(options.disabled),
        'data-empty': (state, options) => flag(isDataTableEmpty(state as DataTableView, options)),
        'data-sorted': (state) => flag(sortOf(state as DataTableView) != null),
      },
      on: {
        keydown: (event, part) => {
          if ((part.options as DataTableOptions).grid) {
            apiOf(part).controller.onKeyDown(eventAt(event as KeyboardEvent, part.el))
          }
        },
      },
      bind: (el, part) => apiOf(part).attachRoot(el as HTMLElement, part),
      state: (state, options) => ({
        grid: options.grid,
        selectable: options.selectable,
        multiple: options.multiple,
        disabled: options.disabled,
        empty: isDataTableEmpty(state as DataTableView, options),
        sorted: sortOf(state as DataTableView) != null,
      }),
    }),
    caption: slot({
      props: { key: keyProp() },
      attrs: { role: 'caption', id: (_, __, props) => `base-ui-${String(props.key)}` },
      bind: (el, part) => {
        const { box } = part.state as DataTableView
        const read = () => {
          if (box.parts.captionId === el.id) return
          box.parts.captionId = el.id || undefined
          box.bump?.()
        }
        read()
        const stop = part.watchProps?.(read)
        return () => {
          stop?.()
          if (box.parts.captionId === (el.id || undefined)) {
            box.parts.captionId = undefined
            box.bump?.(true)
          }
        }
      },
    }),
    header: slot({ props: { key: keyProp() }, attrs: { role: 'rowgroup' } }),
    body: slot({ props: { key: keyProp() }, attrs: { role: 'rowgroup' } }),
    footer: slot({ props: { key: keyProp() }, attrs: { role: 'rowgroup' } }),
    row: slot({
      props: {
        key: keyProp(),
        /** The section the Row is in, from the renderer. */
        section: /* @__PURE__ */ opt.value<DataTableSection>({ internal: true }),
        value: /* @__PURE__ */ opt.value<unknown>({
          doc: 'The value of a body row, which selection holds.',
        }),
        label: /* @__PURE__ */ opt.string({
          doc: 'Overrides the name the announcements read for the row.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component should ignore user interaction.',
        }),
        selectable: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the row can be selected, in a table that is `selectable`.',
        }),
        onAction: /* @__PURE__ */ opt.callback<(eventDetails: DataTableActionDetails) => void>({
          doc: 'Grid mode: called when the row is activated.',
        }),
        index: /* @__PURE__ */ opt.number({ doc: 'Virtualized only: the position in `rows`.' }),
      },
      attrs: {
        role: 'row',
        'aria-selected': (state, options, props) => {
          const info = rowInfoOf(state as DataTableView, options, rowPartOf(props))
          return options.grid && info.selectable ? String(info.selected) : undefined
        },
        'aria-disabled': (state, options, props) =>
          options.grid && rowInfoOf(state as DataTableView, options, rowPartOf(props)).disabled
            ? 'true'
            : undefined,
        'aria-rowindex': (state, options, props) => {
          const index = rowInfoOf(state as DataTableView, options, rowPartOf(props)).rowIndex
          return index === undefined ? undefined : String(index)
        },
        'aria-labelledby': (state, options, props) =>
          options.grid
            ? partsOf(state as DataTableView).rowHeaders.get(String(props.key))?.id || undefined
            : undefined,
        'data-selected': (state, options, props) =>
          flag(rowInfoOf(state as DataTableView, options, rowPartOf(props)).selected),
        'data-disabled': (state, options, props) =>
          flag(rowInfoOf(state as DataTableView, options, rowPartOf(props)).disabled),
        'data-highlighted': (state, options, props) =>
          flag(rowInfoOf(state as DataTableView, options, rowPartOf(props)).highlighted),
      },
      on: {
        click: (event, part) =>
          apiOf(part).controller.onRowClick(part.el as HTMLElement, eventAt(event, part.el)),
      },
      bind: (el, part) => {
        const element = el as HTMLElement
        const { controller } = apiOf(part)
        const view = part.state as DataTableView
        const { parts, checks } = view.box
        const props = () => part.props as RowProps
        const key = String(props().key)
        const meta = (): DataTableRowMeta => {
          const current = props()
          return {
            section: current.section ?? 'body',
            value: current.value,
            disabled: current.disabled ?? false,
            selectable: current.selectable ?? true,
            index: current.index,
            label: current.label,
            getRowHeader: () => parts.rowHeaders.get(key) ?? null,
            onAction: current.onAction,
          }
        }
        const unregister = controller.registerRow(element, meta)
        for (const cell of getDataTableRowCells(element)) controller.cellChanged(cell)
        const release = keep(view, parts.rows, key, element)
        const signature = () => {
          const current = props()
          return [
            current.value,
            current.disabled,
            current.selectable,
            current.index,
            current.section,
          ]
        }
        let last = signature()
        const check = () => {
          const options = part.options as DataTableOptions
          const current = props()
          checkDataTableRow({
            section: current.section ?? 'body',
            grid: options.grid,
            selectable: options.selectable,
            selectOnPress: options.selectOnPress,
            hasRowHeader: parts.rowHeaders.has(key),
            hasCheckbox: (parts.checkboxes.get(key) ?? 0) > 0,
            hasAction: current.onAction != null,
            virtualized: isVirtualized(part.state as DataTableView, options),
            index: current.index,
          })
        }
        checks.set(`row:${key}`, check)
        queueMicrotask(() => checks.has(`row:${key}`) && check())
        const stop = part.watchProps?.(() => {
          const changes = controller.changes
          const next = signature()
          if (!next.every((entry, index) => Object.is(entry, last[index]))) {
            last = next
            controller.rowChanged()
          }
          for (const cell of getDataTableRowCells(element)) controller.cellChanged(cell)
          if (controller.changes !== changes) view.box.bump?.()
        })
        return () => {
          stop?.()
          checks.delete(`row:${key}`)
          unregister()
          release()
        }
      },
      state: (state, options, props) => {
        const info = rowInfoOf(state as DataTableView, options, rowPartOf(props))
        return { selected: info.selected, disabled: info.disabled, highlighted: info.highlighted }
      },
    }),
    columnHeader: slot({
      props: {
        key: keyProp(),
        row: rowProp(),
        columnIndex: /* @__PURE__ */ opt.number({
          doc: 'The 0-based index of the column, with `columnCount`.',
        }),
        column: /* @__PURE__ */ opt.string({
          doc: 'The id of the column, which the sort names.',
        }),
        label: /* @__PURE__ */ opt.string({
          doc: 'The name of the column the sort announcement reads.',
        }),
      },
      attrs: {
        ...COLUMN_HEADER.attrs,
        'aria-sort': (state, _, props) =>
          getDataTableColumnSort(state as DataTableView, (props as CellProps).column) ?? undefined,
        'data-sortable': (state, _, props) =>
          flag(partsOf(state as DataTableView).triggers.has(String(props.key))),
        'data-sort-direction': (state, _, props) =>
          getDataTableColumnSort(state as DataTableView, (props as CellProps).column) ?? undefined,
      },
      bind: (el, part) => {
        const release = COLUMN_HEADER.bind(el, part)
        const view = part.state as DataTableView
        const props = () => part.props as CellProps
        const key = String(props().key)
        const unregister = apiOf(part).controller.registerColumn(el as HTMLElement, () => ({
          column: props().column,
          label: props().label,
          getTriggerText: () => view.box.parts.triggers.get(key)?.textContent ?? null,
        }))
        return () => {
          unregister()
          release()
        }
      },
      state: (state, options, props) => ({
        sortable: partsOf(state as DataTableView).triggers.has(String(props.key)),
        sortDirection: getDataTableColumnSort(state as DataTableView, (props as CellProps).column),
        highlighted: cellInfoOf(state as DataTableView, options, props.key).highlighted,
      }),
    }),
    rowHeader: slot({
      props: {
        key: keyProp(),
        row: rowProp(),
        columnIndex: /* @__PURE__ */ opt.number({
          doc: 'The 0-based index of the column, with `columnCount`.',
        }),
      },
      attrs: {
        id: (_, __, props) => `base-ui-${String(props.key)}`,
        ...ROW_HEADER.attrs,
        ...rowCellAttrs,
      },
      present: (state, options, props) => !isWindowedOut(state as DataTableView, options, props),
      instant: true,
      bind: (el, part) => {
        const release = ROW_HEADER.bind(el, part)
        const row = (part.props as CellProps).row
        if (!row || row.placeholder) return release
        const view = part.state as DataTableView
        const map = view.box.parts.rowHeaders
        const stopKeep = keep(view, map, row.key, el as HTMLElement)
        let id = el.id
        const stop = part.watchProps?.(() => {
          if (el.id !== id) {
            id = el.id
            view.box.bump?.()
          }
        })
        return () => {
          stop?.()
          stopKeep()
          release()
        }
      },
      state: (state, options, props) => rowCellState(state as DataTableView, options, props),
    }),
    cell: slot({
      props: {
        key: keyProp(),
        row: rowProp(),
        columnIndex: /* @__PURE__ */ opt.number({
          doc: 'The 0-based index of the column, with `columnCount`.',
        }),
      },
      attrs: { ...CELL.attrs, ...rowCellAttrs },
      present: (state, options, props) => !isWindowedOut(state as DataTableView, options, props),
      instant: true,
      bind: CELL.bind,
      state: (state, options, props) => rowCellState(state as DataTableView, options, props),
    }),
    sortTrigger: slot({
      props: {
        key: keyProp(),
        header: headerProp(),
        firstDirection: /* @__PURE__ */ opt.enum(['ascending', 'descending'] as const, {
          default: 'ascending',
          doc: 'The direction of the first press on an unsorted column.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component should ignore user interaction.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
      },
      attrs: {
        'data-sort-direction': (state, _, props) =>
          getDataTableColumnSort(state as DataTableView, headerOf(props)?.column) ?? undefined,
        'data-disabled': (_, options, props) => flag(props.disabled || options.disabled),
      },
      on: {
        click: (event, part) => {
          const props = part.props as TriggerProps
          const options = part.options as DataTableOptions
          if (props.disabled || options.disabled) return
          apiOf(part).controller.onSortTriggerPress(
            props.header?.column,
            props.firstDirection ?? 'ascending',
            event,
          )
        },
      },
      bind: (el, part) => {
        const header = headerOf(part.props as TriggerProps)
        checkDataTableSortTrigger(header?.column)
        if (!header) return undefined
        return keep(
          part.state as DataTableView,
          (part.state as DataTableView).box.parts.triggers,
          header.key,
          el as HTMLElement,
        )
      },
      state: (state, options, props) => ({
        sortDirection: getDataTableColumnSort(state as DataTableView, headerOf(props)?.column),
        disabled: Boolean(props.disabled) || options.disabled,
      }),
    }),
    sortIndicator: slot({
      props: { key: keyProp(), header: headerProp() },
      attrs: {
        'aria-hidden': 'true',
        'data-sort-direction': (state, _, props) =>
          getDataTableColumnSort(state as DataTableView, headerOf(props)?.column) ?? undefined,
      },
      state: (state, _, props) => ({
        sortDirection: getDataTableColumnSort(state as DataTableView, headerOf(props)?.column),
      }),
    }),
    rowCheckbox: slot({
      ...ROW_CHECKBOX,
      props: {
        ...ROW_CHECKBOX.props,
        /** The checkbox's id, from the author or the renderer: it names the row with it. */
        id: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_, __, props) => props.id ?? `base-ui-${String(props.key)}`,
        ...ROW_CHECKBOX.attrs,
        'aria-labelledby': (state, _, props) => {
          const row = (props as CheckboxProps).row
          const header = row
            ? partsOf(state as DataTableView).rowHeaders.get(row.key)?.id
            : undefined
          const id = props.id ?? `base-ui-${String(props.key)}`
          return header ? `${id} ${header}` : undefined
        },
      },
      bind: (_, part) => {
        const row = (part.props as CheckboxProps).row
        if (!row || row.placeholder) return undefined
        const view = part.state as DataTableView
        const { checkboxes } = view.box.parts
        checkboxes.set(row.key, (checkboxes.get(row.key) ?? 0) + 1)
        return () => {
          const count = (checkboxes.get(row.key) ?? 1) - 1
          if (count > 0) checkboxes.set(row.key, count)
          else checkboxes.delete(row.key)
        }
      },
    }),
    selectAllCheckbox: slot({
      ...SELECT_ALL_CHECKBOX,
      bind: (_, part) => {
        const key = String((part.props as CheckboxProps).key)
        const { box } = part.state as DataTableView
        const check = () => checkDataTableSelectAll((part.options as DataTableOptions).multiple)
        box.checks.set(`all:${key}`, check)
        check()
        return () => {
          box.checks.delete(`all:${key}`)
        }
      },
    }),
    checkboxIndicator: slot({
      props: {
        key: keyProp(),
        /** The checkbox the indicator is in, from the renderer. */
        checkbox: /* @__PURE__ */ opt.value<DataTableCheckboxPart | undefined>({ internal: true }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the element in the DOM while the checkbox is unchecked.',
        }),
        transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
          internal: true,
        }),
      },
      attrs: {
        'data-checked': (state, options, props) => {
          const info = getDataTableCheckboxInfo(state as DataTableView, options, props.checkbox)
          return flag(!info.indeterminate && info.checked)
        },
        'data-unchecked': (state, options, props) => {
          const info = getDataTableCheckboxInfo(state as DataTableView, options, props.checkbox)
          return flag(!info.indeterminate && !info.checked)
        },
        'data-indeterminate': (state, options, props) =>
          flag(
            getDataTableCheckboxInfo(state as DataTableView, options, props.checkbox).indeterminate,
          ),
        'data-disabled': (state, options, props) =>
          flag(getDataTableCheckboxInfo(state as DataTableView, options, props.checkbox).disabled),
        'data-starting-style': (_, __, props) => flag(props.transitionStatus === 'starting'),
        'data-ending-style': (_, __, props) => flag(props.transitionStatus === 'ending'),
      },
      present: (state, options, props) => {
        if (props.keepMounted) return true
        const info = getDataTableCheckboxInfo(state as DataTableView, options, props.checkbox)
        return info.checked || info.indeterminate
      },
      state: (state, options, props) => {
        const info = getDataTableCheckboxInfo(state as DataTableView, options, props.checkbox)
        return {
          checked: info.checked,
          indeterminate: info.indeterminate,
          disabled: info.disabled,
          transitionStatus: props.transitionStatus,
        }
      },
    }),
    empty: slot({
      props: { key: keyProp() },
      attrs: { role: 'row' },
      present: (state, options) => isDataTableEmpty(state as DataTableView, options),
      instant: true,
    }),
    status: slot({
      attrs: STATUS_ATTRS,
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

type RowProps = {
  key?: string
  section?: DataTableSection
  value?: unknown
  label?: string
  disabled?: boolean
  selectable?: boolean
  index?: number
  onAction?: DataTableRowMeta['onAction']
}

type TriggerProps = {
  key?: string
  header?: DataTableHeaderPart | undefined
  firstDirection?: DataTableSortDirection
  disabled?: boolean
  nativeButton?: boolean
}

const rowPartOf = (props: RowProps): DataTableRowPart => ({
  key: String(props.key ?? ''),
  section: props.section ?? 'body',
  value: props.value,
  disabled: props.disabled ?? false,
  selectable: props.selectable ?? true,
  index: props.index,
})

const headerOf = (props: { header?: DataTableHeaderPart | undefined }) => props.header

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const dataTableTags = {
  root: 'table',
  caption: 'caption',
  header: 'thead',
  body: 'tbody',
  footer: 'tfoot',
  row: 'tr',
  columnHeader: 'th',
  rowHeader: 'th',
  cell: 'td',
  sortTrigger: 'button',
  sortIndicator: 'span',
  rowCheckbox: 'span',
  selectAllCheckbox: 'span',
  checkboxIndicator: 'span',
  empty: 'tr',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const dataTableSamples = {
  sort: [null, { column: 'name', direction: 'ascending' }],
  defaultSort: [undefined, { column: 'price', direction: 'descending' }],
}

const dataTableColumn = (index: number) => ({ columnIndex: { when: 'columns', value: index } })

const dataTableIndicator = (): PartNode => ({ part: 'CheckboxIndicator' })

const dataTableRow = (value: string): PartNode => ({
  part: 'Row',
  when: '!empty',
  props: { value, ...(value === 'b' ? { label: 'Beta' } : {}) },
  children: [
    {
      part: 'Cell',
      bind: dataTableColumn(0),
      children: [{ part: 'RowCheckbox', when: 'checkboxes', children: [dataTableIndicator()] }],
    },
    { part: 'RowHeader', bind: dataTableColumn(1), children: [value] },
    { part: 'Cell', bind: dataTableColumn(2), children: [String(value.length)] },
  ],
})

const dataTableSort = (title: string): PartNode => ({
  part: 'SortTrigger',
  children: [title, { part: 'SortIndicator' }],
})

export const dataTableTree: PartTree = {
  component: 'DataTable',
  root: {
    part: 'Root',
    options: true,
    bind: {
      'aria-label': { when: '!caption', value: 'Products' },
      selectable: 'selectable',
      multiple: 'multiple',
      selectOnPress: { when: ['selectable', '!checkboxes'], value: true, otherwise: false },
      columnCount: { when: 'columns', value: 3 },
      defaultValue: { from: 'selection', list: 'multiple' },
    },
    children: [
      { part: 'Caption', when: 'caption', children: ['Products'] },
      {
        part: 'Header',
        children: [
          {
            part: 'Row',
            children: [
              {
                part: 'ColumnHeader',
                bind: dataTableColumn(0),
                children: [
                  {
                    part: 'SelectAllCheckbox',
                    when: ['checkboxes', 'multiple'],
                    children: [dataTableIndicator()],
                  },
                ],
              },
              {
                part: 'ColumnHeader',
                props: { column: 'name' },
                bind: dataTableColumn(1),
                children: [dataTableSort('Name')],
              },
              {
                part: 'ColumnHeader',
                props: { column: 'price', label: 'Price' },
                bind: dataTableColumn(2),
                children: [dataTableSort('Cost')],
              },
            ],
          },
        ],
      },
      {
        part: 'Body',
        children: [
          dataTableRow('a'),
          dataTableRow('b'),
          {
            part: 'Empty',
            children: [
              {
                part: 'Cell',
                props: { colSpan: 3 },
                bind: dataTableColumn(0),
                children: ['No products'],
              },
            ],
          },
        ],
      },
      {
        part: 'Footer',
        children: [
          {
            part: 'Row',
            children: [
              { part: 'Cell', bind: dataTableColumn(0) },
              { part: 'RowHeader', bind: dataTableColumn(1), children: ['Total'] },
              { part: 'Cell', bind: dataTableColumn(2), children: ['2'] },
            ],
          },
        ],
      },
    ],
  },
}
