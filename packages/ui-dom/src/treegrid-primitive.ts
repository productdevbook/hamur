import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  defaultItemEquality,
  getDataTableSortDirection,
  getTreegridAriaProps,
  getTreegridLabels,
  getTreegridRowAriaProps,
  getTreegridRowHeaderStyle,
  getTreegridRowState,
  styleToString,
} from '@hamur/ui-core'
import type {
  DataTableSort,
  DataTableSortDirection,
  ItemEqualityComparer,
  TreeRow,
  TreegridLabels,
  TreegridRowState,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { getRowCells } from './cell-controls'
import {
  TreegridController,
  TreegridNameCheck,
  checkTreegridCell,
  checkTreegridProps,
  checkTreegridRow,
  checkTreegridSelectAll,
  checkTreegridSortTrigger,
  createTreegridChangeDetails,
  createTreegridExpandedChangeDetails,
  createTreegridSortChangeDetails,
} from './treegrid'
import type {
  TreegridActionDetails,
  TreegridCheckboxInfo,
  TreegridCommitReason,
  TreegridControllerParams,
  TreegridHighlightDetails,
  TreegridRowInfo,
  TreegridRowMeta,
  TreegridSection,
} from './treegrid'
import { eventAt } from './event-at'
import { keysAfterRows } from './keys-after-rows'
import { LiveStatus } from './live-status'
import { createVirtualizerRegistry, withVirtualizerHighlight } from './virtualizer-host'
import type { VirtualizerRegistry } from './virtualizer-host'

type TreegridReason = typeof REASONS.pointer | typeof REASONS.keyboard

const treegridOptions = /* @__PURE__ */ defineOptions({
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({
    doc: 'The top-level items of the tree.',
  }),
  getItemChildren: /* @__PURE__ */ opt.callback<
    (item: any) => readonly unknown[] | null | undefined
  >({
    doc: 'The children of an item: an array, `null` when they are not loaded yet, or `undefined` for a leaf.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'The name of an item, for typeahead and the announcements when its row has no row header text.',
  }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'The string form of an item, which keys the rows the body renders.',
  }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to determine if an item matches a selected or expanded value.',
  }),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any) => boolean>({
    doc: 'Whether an item is disabled; its descendants are too.',
  }),
  isItemSelectable: /* @__PURE__ */ opt.callback<(item: any) => boolean>({
    doc: 'Whether an item can be selected, in a treegrid that is `selectable`.',
  }),
  expanded: /* @__PURE__ */ opt.value<readonly unknown[], TreegridReason>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard],
    doc: 'The expanded items. Use when controlled.',
  }),
  expandOnPress: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether a press on a parent row outside its controls toggles it.',
  }),
  loadChildren: /* @__PURE__ */ opt.callback<NonNullable<TreegridControllerParams['loadChildren']>>(
    {
      doc: 'Loads the children of an item whose `getItemChildren` is `null`, when it is first expanded.',
    },
  ),
  onLoadChildrenError: /* @__PURE__ */ opt.callback<(item: any, error: unknown) => void>({
    doc: 'Called when `loadChildren` fails.',
  }),
  value: /* @__PURE__ */ opt.value<unknown, TreegridReason>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard],
    doc: 'The selected items. Use when controlled.\nAn array when `multiple` is `true`.',
  }),
  selectable: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether rows can be selected at all.',
  }),
  multiple: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether several rows can be selected.',
  }),
  selectOnPress: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether a press on a selectable row outside its controls selects it.',
  }),
  disallowEmptySelection: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the gesture that would clear the last selected row is refused.',
  }),
  cascade: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'With `multiple`: whether checking a parent checks its descendants, and a parent shows mixed when some are checked.',
  }),
  cascadeValue: /* @__PURE__ */ opt.enum(['all', 'parents', 'leaves'] as const, {
    default: 'all',
    doc: 'With `cascade`: which checked items the value holds.',
  }),
  sort: /* @__PURE__ */ opt.value<DataTableSort, typeof REASONS.triggerPress>({
    controlled: true,
    reasons: [REASONS.triggerPress],
    doc: 'The current sort: a column and its direction, or `null`. Use when controlled.',
  }),
  virtualized: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the app renders only some visible rows (a virtualizer), each with its `index`.',
  }),
  onRowHighlighted: /* @__PURE__ */ opt.callback<
    (item: unknown, eventDetails: TreegridHighlightDetails) => void
  >({ doc: 'Virtualized only: called when a key targets a row that is not rendered.' }),
  columnCount: /* @__PURE__ */ opt.number({
    doc: 'The number of columns the treegrid has, rendered or not.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<TreegridLabels> | undefined>({
    doc: 'The texts of the status region and the checkboxes.',
  }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export type TreegridOptions = ResolvedOptions<typeof treegridOptions>

/**
 * A row as the parts inside it read it: its key, its section, and for a body row its place in the
 * tree. The renderer gives each part placed in a Row (or in the Empty row, `placeholder`) this
 * object as its `row` prop.
 */
export interface TreegridRowPart {
  readonly key: string
  readonly section: TreegridSection
  /** The visible row of a body row. */
  readonly row?: TreeRow | undefined
  readonly index?: number | undefined
  /** The rendered columns of a column-windowed Virtualizer row: the start, inclusive. */
  readonly columnStart?: number | undefined
  /** The end of the rendered columns, exclusive. */
  readonly columnEnd?: number | undefined
  /** The Empty row: no row of the treegrid, so its cells take no row state. */
  readonly placeholder?: boolean | undefined
}

/** A ColumnHeader as its SortTrigger and SortIndicator read it. */
export interface TreegridHeaderPart {
  readonly key: string
  readonly column: string | undefined
}

/** A RowCheckbox (`row`) or the SelectAllCheckbox (`all`), as its CheckboxIndicator reads it. */
export interface TreegridCheckboxPart {
  readonly kind: 'row' | 'all'
  readonly row?: TreegridRowPart | undefined
  /** The checkbox's own `disabled`. */
  readonly disabled: boolean
}

/** The elements of the parts the controller and the attributes read, by their owner's key. */
export interface TreegridParts {
  rows: Map<string, HTMLElement>
  cells: Map<string, HTMLElement>
  rowHeaders: Map<string, HTMLElement>
  triggers: Map<string, HTMLElement>
  captionId: string | undefined
}

export interface TreegridBox {
  controller: TreegridController | undefined
  view: () => { state: TreegridView; options: TreegridOptions }
  live: boolean
  parts: TreegridParts
  registry: VirtualizerRegistry | undefined
  /** The empty selection, fixed by the first `multiple`. */
  empty: unknown
  checks: Map<string, () => void>
  /** The Root part's `aria-label` and `aria-labelledby`, for the name check. */
  rootProps: (() => { 'aria-label'?: string; 'aria-labelledby'?: string }) | undefined
  commit: TreegridControllerParams['commit'] | undefined
  commitExpanded: TreegridControllerParams['commitExpanded'] | undefined
  commitSort: TreegridControllerParams['commitSort'] | undefined
  /** Raises the parts' revision; `release` for a part that let go of its element. */
  bump: ((release?: boolean) => void) | undefined
}

/** The state as the attributes read it. */
export interface TreegridView {
  readonly value: unknown
  readonly expanded: readonly unknown[] | undefined
  readonly sort: DataTableSort | undefined
  /** Raised each time the controller's state or the mounted parts change. */
  readonly revision: number
  /** Whether the Root is bound. */
  readonly mounted: boolean
  /** Whether an enabled Virtualizer is registered with the treegrid. */
  readonly hostActive: boolean
  readonly box: TreegridBox
}

export interface TreegridApi {
  readonly controller: TreegridController
  /** The treegrid's Virtualizer registry, which a renderer's Virtualizer host channel shares. */
  readonly virtualizer: VirtualizerRegistry
  /** Call after every commit of the Root: the sort announcement and the development checks. */
  sync(): void
  attachRoot(element: HTMLElement, part: PartContext): () => void
}

const NO_VALUES: readonly unknown[] = []
const labelCache = new WeakMap<object, TreegridLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getTreegridLabels(undefined)
const labelsOf = (options: TreegridOptions) => {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let merged = labelCache.get(labels)
  if (!merged) labelCache.set(labels, (merged = getTreegridLabels(labels)))
  return merged
}

const selectionOf = (state: TreegridView, options: TreegridOptions) => {
  if (state.value != null) return state.value
  const { box } = state
  if (box.empty === undefined) box.empty = options.multiple ? [] : null
  return box.empty
}
const expandedOf = (state: TreegridView) => state.expanded ?? NO_VALUES
const sortOf = (state: TreegridView): DataTableSort => state.sort ?? null
const isVirtualized = (state: TreegridView, options: TreegridOptions) =>
  options.virtualized || state.hostActive
/** The `aria-colcount` and the columns `aria-colindex` counts in. */
const columnCountOf = (state: TreegridView, options: TreegridOptions) =>
  options.columnCount ?? (state.hostActive ? state.box.registry?.get()?.columnCount : undefined)

function paramsOf(box: TreegridBox): TreegridControllerParams {
  const { state, options } = box.view()
  return {
    items: options.items ?? NO_VALUES,
    getItemChildren: options.getItemChildren,
    itemToStringLabel: options.itemToStringLabel,
    isItemEqualToValue: options.isItemEqualToValue ?? defaultItemEquality,
    isItemDisabled: options.isItemDisabled,
    isItemSelectable: options.isItemSelectable,
    selectable: options.selectable,
    multiple: options.multiple,
    cascade: options.cascade,
    cascadeValue: options.cascadeValue,
    disallowEmptySelection: options.disallowEmptySelection,
    selectOnPress: options.selectOnPress,
    expandOnPress: options.expandOnPress,
    disabled: options.disabled,
    direction: options.direction,
    virtualized: isVirtualized(state, options),
    loadChildren: options.loadChildren,
    onLoadChildrenError: options.onLoadChildrenError,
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
    getExpanded: () => expandedOf(box.view().state),
    commitExpanded: (next, reason, event, extra) =>
      box.commitExpanded?.(next, reason, event, extra) ?? false,
    getSort: () => sortOf(box.view().state),
    commitSort: (next, event) => box.commitSort?.(next, event) ?? false,
  }
}

/**
 * The instance's controller, made with its state so the server renders its first state too. Reads
 * what the controller's answers depend on, so a part re-renders when one changes.
 */
function controllerOf(state: TreegridView, options: TreegridOptions) {
  void [state.revision, state.value, state.expanded, state.sort, state.hostActive, state.mounted]
  void [options.items, options.getItemChildren, options.itemToStringLabel, options.isItemDisabled]
  void [options.isItemSelectable, options.isItemEqualToValue, options.selectable, options.multiple]
  void [options.cascade, options.disabled, options.virtualized]
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new TreegridController(() => paramsOf(box))
  return box.controller
}

const NO_ROW: TreegridRowPart = { key: '', section: 'body', placeholder: true }
const NO_ROW_INFO: TreegridRowInfo = {
  row: null,
  selectable: false,
  selected: false,
  checked: 'unchecked',
  disabled: false,
  highlighted: false,
  tabStop: false,
  loading: false,
  loadError: false,
  rowIndex: undefined,
}

/** What a Row and the parts inside it render: the controller's answer for the row. */
export function getTreegridRowPartInfo(
  state: TreegridView,
  options: TreegridOptions,
  row: TreegridRowPart | undefined,
): TreegridRowInfo {
  const current = row ?? NO_ROW
  const controller = controllerOf(state, options)
  if (current.placeholder) return NO_ROW_INFO
  return controller.getRowInfo(state.box.parts.rows.get(current.key) ?? null, {
    section: current.section,
    value: current.row?.value,
    index: current.index,
  })
}

const rowInfoOf = getTreegridRowPartInfo

/** The state of a row as its parts read it. */
export function getTreegridRowPartState(
  state: TreegridView,
  options: TreegridOptions,
  row: TreegridRowPart | undefined,
): TreegridRowState {
  const info = rowInfoOf(state, options, row)
  return getTreegridRowState(info)
}

const cellInfoOf = (state: TreegridView, options: TreegridOptions, key: unknown) =>
  controllerOf(state, options).getCellInfo(state.box.parts.cells.get(String(key)) ?? null)

/** What a checkbox and its CheckboxIndicator render. */
export function getTreegridCheckboxInfo(
  state: TreegridView,
  options: TreegridOptions,
  checkbox: TreegridCheckboxPart | undefined,
): TreegridCheckboxInfo {
  const controller = controllerOf(state, options)
  const disabled = checkbox?.disabled ?? false
  if (checkbox?.kind === 'all') return controller.getSelectAllInfo(disabled)
  return controller.getRowCheckboxInfo(checkbox?.row?.row?.value, disabled)
}

/** Whether the treegrid has no rows (the Empty part is present). */
export const isTreegridEmpty = (state: TreegridView, options: TreegridOptions) =>
  controllerOf(state, options).isEmpty()

/** The visible rows, in order: what the Body renders. */
export const getTreegridRows = (state: TreegridView, options: TreegridOptions) =>
  controllerOf(state, options).getRows()

/** The direction a ColumnHeader's column is sorted in, `null` when it is not. */
export const getTreegridColumnSort = (state: TreegridView, column: string | undefined) =>
  getDataTableSortDirection(sortOf(state), column)

const partsOf = (state: TreegridView) => {
  void state.revision
  return state.box.parts
}

const flag = (value: unknown) => (value ? '' : undefined)
const ariaOf = (value: unknown) => (value === undefined ? undefined : String(value))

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
const rowProp = () => /* @__PURE__ */ opt.value<TreegridRowPart | undefined>({ internal: true })
/** The ColumnHeader a part is placed in, from the renderer. */
const headerProp = () =>
  /* @__PURE__ */ opt.value<TreegridHeaderPart | undefined>({ internal: true })

type CellProps = {
  key?: string
  row?: TreegridRowPart | undefined
  columnIndex?: number | undefined
  column?: string | undefined
  label?: string | undefined
}

const RELEASES_PER_TASK = 20

/** Keeps a part's element by its owner's key and bumps; returns the release. */
function keep(state: TreegridView, map: Map<string, HTMLElement>, key: string, el: HTMLElement) {
  map.set(key, el)
  state.box.bump?.()
  return () => {
    if (map.get(key) === el) {
      map.delete(key)
      state.box.bump?.(true)
    }
  }
}

const apis = new WeakMap<AnyInstance, TreegridApi>()
const apiOf = (part: { api: unknown }) => part.api as TreegridApi

/** The cell of `node`: the nearest element bound as a cell part. */
function cellOf(cells: Set<HTMLElement>, node: Node | null, root: Element) {
  for (let current = node; current && current !== root; current = current.parentNode) {
    if (cells.has(current as HTMLElement)) return current as HTMLElement
  }
  return undefined
}

function createApi(context: Context<any, any>): TreegridApi {
  const state = () => context.state as TreegridView
  const options = () => context.options as TreegridOptions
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
  // Past the first bump of a task the rest wait for one raise (Data Table's): a first render binds
  // a part per cell. A release raises at once up to twenty a task.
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
    const details = createTreegridChangeDetails(reason, event)
    change('value', next, { reason: details.reason, event, shared: details })
    return !details.isCanceled
  }
  box.commitExpanded = (next, reason, event, extra) => {
    const details = createTreegridExpandedChangeDetails(reason, event, extra)
    change('expanded', next, { reason: details.reason, event, shared: details })
    return !details.isCanceled
  }
  box.commitSort = (next, event) => {
    const details = createTreegridSortChangeDetails(event)
    change('sort', next, { reason: details.reason, event, shared: details })
    return !details.isCanceled
  }
  const controller = controllerOf(state(), options())
  context.own(controller.subscribe(() => controller.changes !== seen && raise()))
  const syncHost = () => {
    context.set('hostActive', virtualizer.isActive())
    raise()
  }
  context.own(virtualizer.subscribe(syncHost))
  if (virtualizer.isActive()) syncHost()
  const nameCheck = new TreegridNameCheck()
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
      const next = [current.cascade, current.multiple]
      if (!next.every((entry, index) => Object.is(entry, props[index]))) {
        props = next
        checkTreegridProps({ cascade: current.cascade, multiple: current.multiple })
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
      box.rootProps = () => part.props as ReturnType<NonNullable<TreegridBox['rootProps']>>
      controller.setRootElement(element)
      context.set('mounted', true)
      controller.syncSort(sortOf(state()))
      const { instance } = context
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        void (view.state as TreegridView).sort
        // A controlled sort is written while the renderer renders: announce it after.
        queueMicrotask(() => {
          if (instance.destroyed) return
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

/** Measures the cells of the bound treegrid again when their content or a control in it changes. */
function watchCells(el: HTMLElement, box: TreegridBox, controller: TreegridController) {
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

/** The attributes and binding of the three cell parts: their role, column, tab stop and state. */
function cellSlot(kind: 'gridcell' | 'rowheader' | 'columnheader') {
  return {
    attrs: {
      role: kind,
      scope: () => (kind === 'gridcell' ? undefined : kind === 'rowheader' ? 'row' : 'col'),
      'aria-colindex': (state: TreegridView, options: TreegridOptions, props: CellProps) =>
        columnCountOf(state, options) != null && props.columnIndex != null
          ? String(props.columnIndex + 1)
          : undefined,
      tabindex: (state: TreegridView, options: TreegridOptions, props: CellProps) => {
        if (!state.mounted || props.row?.placeholder) return undefined
        const info = cellInfoOf(state, options, props.key)
        return info.focusable ? (info.tabStop ? '0' : '-1') : undefined
      },
      'data-highlighted': (state: TreegridView, options: TreegridOptions, props: CellProps) =>
        flag(cellInfoOf(state, options, props.key).highlighted),
    },
    bind: (el: Element, part: PartContext) => {
      const element = el as HTMLElement
      const view = part.state as TreegridView
      const { controller } = apiOf(part)
      const props = () => part.props as CellProps
      const key = String(props().key)
      controller.cellChanged(element)
      const release = keep(view, view.box.parts.cells, key, element)
      const check = () =>
        checkTreegridCell(
          columnCountOf(part.state as TreegridView, part.options as TreegridOptions),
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
const isWindowedOut = (state: TreegridView, options: TreegridOptions, props: CellProps) => {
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
  'data-selected': (state: TreegridView, options: TreegridOptions, props: CellProps) =>
    flag(rowInfoOf(state, options, props.row).selected),
  'data-disabled': (state: TreegridView, options: TreegridOptions, props: CellProps) =>
    flag(rowInfoOf(state, options, props.row).disabled),
}

const rowCellState = (state: TreegridView, options: TreegridOptions, props: CellProps) => {
  const info = rowInfoOf(state, options, props.row)
  return {
    selected: info.selected,
    disabled: info.disabled,
    highlighted: cellInfoOf(state, options, props.key).highlighted,
  }
}

type CheckboxProps = {
  key?: string
  row?: TreegridRowPart | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  id?: string | undefined
}

const checkboxOf = (kind: 'row' | 'all', props: CheckboxProps): TreegridCheckboxPart => ({
  kind,
  row: props.row,
  disabled: props.disabled ?? false,
})

const nativeOf = (props: CheckboxProps) => props.nativeButton ?? false

/** The attributes, keys and press of the two checkboxes. */
function checkboxSlot(kind: 'row' | 'all') {
  const info = (state: TreegridView, options: TreegridOptions, props: CheckboxProps) =>
    getTreegridCheckboxInfo(state, options, checkboxOf(kind, props))
  const press = (part: PartContext, event: Event, reason: TreegridCommitReason) => {
    const { controller } = apiOf(part)
    if (kind === 'all') {
      controller.onSelectAllPress(event, reason)
      return
    }
    const row = (part.props as CheckboxProps).row
    const view = part.state as TreegridView
    controller.onRowCheckboxPress(
      row ? (view.box.parts.rows.get(row.key) ?? null) : null,
      event,
      reason,
    )
  }
  return {
    props: {
      key: keyProp(),
      row: rowProp(),
      disabled: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the component should ignore user interaction.',
      }),
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
    },
    attrs: {
      role: 'checkbox',
      type: (_: unknown, __: unknown, props: CheckboxProps) =>
        nativeOf(props) ? 'button' : undefined,
      'aria-checked': (state: TreegridView, options: TreegridOptions, props: CheckboxProps) => {
        const current = info(state, options, props)
        return current.indeterminate ? 'mixed' : String(current.checked)
      },
      'aria-disabled': (state: TreegridView, options: TreegridOptions, props: CheckboxProps) =>
        info(state, options, props).disabled ? 'true' : undefined,
      'aria-label': (_: unknown, options: TreegridOptions) =>
        kind === 'all' ? labelsOf(options).selectAll : labelsOf(options).selectRow,
      tabindex: '-1',
      'data-checked': (state: TreegridView, options: TreegridOptions, props: CheckboxProps) => {
        const current = info(state, options, props)
        return flag(!current.indeterminate && current.checked)
      },
      'data-unchecked': (state: TreegridView, options: TreegridOptions, props: CheckboxProps) => {
        const current = info(state, options, props)
        return flag(!current.indeterminate && !current.checked)
      },
      'data-indeterminate': (state: TreegridView, options: TreegridOptions, props: CheckboxProps) =>
        flag(info(state, options, props).indeterminate),
      'data-disabled': (state: TreegridView, options: TreegridOptions, props: CheckboxProps) =>
        flag(info(state, options, props).disabled),
    },
    on: {
      click: (event: Event, part: PartContext) => {
        const props = part.props as CheckboxProps
        if (info(part.state as TreegridView, part.options as TreegridOptions, props).disabled) {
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
        if (!info(part.state as TreegridView, part.options as TreegridOptions, props).disabled) {
          press(part, event, 'keyboard')
        }
      },
    },
    state: (state: TreegridView, options: TreegridOptions, props: CheckboxProps) => {
      const current = info(state, options, props)
      return {
        checked: current.checked,
        indeterminate: current.indeterminate,
        disabled: current.disabled,
      }
    },
  }
}

const ROW_CHECKBOX = /* @__PURE__ */ checkboxSlot('row')
const SELECT_ALL_CHECKBOX = /* @__PURE__ */ checkboxSlot('all')
const CELL = /* @__PURE__ */ cellSlot('gridcell')
const ROW_HEADER = /* @__PURE__ */ cellSlot('rowheader')
const COLUMN_HEADER = /* @__PURE__ */ cellSlot('columnheader')

type RowProps = {
  key?: string
  section?: TreegridSection
  row?: TreeRow | undefined
  label?: string
  index?: number
  onAction?: TreegridRowMeta['onAction']
}

type TriggerProps = {
  key?: string
  header?: TreegridHeaderPart | undefined
  firstDirection?: DataTableSortDirection
  disabled?: boolean
  nativeButton?: boolean
}

const rowPartOf = (props: RowProps): TreegridRowPart => ({
  key: String(props.key ?? ''),
  section: props.section ?? 'body',
  row: props.row,
  index: props.index,
})

const headerOf = (props: { header?: TreegridHeaderPart | undefined }) => props.header

const rowAriaOf = (state: TreegridView, options: TreegridOptions, props: RowProps) => {
  const part = rowPartOf(props)
  const info = rowInfoOf(state, options, part)
  return getTreegridRowAriaProps({
    row: part.section === 'body' ? info.row : null,
    selectable: options.selectable && Boolean(info.row?.node.selectable),
    selected: info.selected,
    disabled: info.disabled,
    busy: info.loading,
    rowIndex: info.rowIndex,
  })
}

const rowStateOf = (state: TreegridView, options: TreegridOptions, props: { row?: unknown }) =>
  getTreegridRowPartState(state, options, props.row as TreegridRowPart | undefined)

/**
 * Treegrid as a primitive (01 · The primitive): the Root is the `<table role="treegrid">`, with its
 * Caption, the keyed Header, Body and Footer sections, the keyed Rows (a body Row with the visible
 * row the Body gave it) and the cells inside them (ColumnHeader, RowHeader, Cell), a RowHeader's
 * RowToggle and RowCheckbox, a ColumnHeader's SortTrigger, SortIndicator and SelectAllCheckbox,
 * their CheckboxIndicator, the Empty row while there are no items, and the status region after the
 * Root. `TreegridController` is its runtime, one per instance, made with the state so the server
 * renders the rows, their levels, positions and sizes, and the tab stop from the options alone.
 * A part placed in a Row gets the Row's `TreegridRowPart` as its `row` prop from the renderer, a part
 * placed in a ColumnHeader its `TreegridHeaderPart` as `header`, a CheckboxIndicator its checkbox's
 * `TreegridCheckboxPart` as `checkbox`.
 */
export const treegridPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'treegrid',
  options: treegridOptions,
  uses: [
    keysAfterRows,
    /* @__PURE__ */ pressable({
      slot: 'sortTrigger',
      disabled: (_: unknown, options: TreegridOptions, props: { disabled?: boolean }) =>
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
        triggers: new Map(),
        captionId: undefined,
      },
      registry: undefined,
      empty: undefined,
      checks: new Map(),
      rootProps: undefined,
      commit: undefined,
      commitExpanded: undefined,
      commitSort: undefined,
      bump: undefined,
    } as TreegridBox,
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
        /** The Root's name: an author's name keeps the Caption from labelling the treegrid. */
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'treegrid',
        'aria-multiselectable': (_, options) =>
          options.selectable && options.multiple ? 'true' : undefined,
        'aria-disabled': (_, options) => (options.disabled ? 'true' : undefined),
        'aria-rowcount': (state, options) =>
          ariaOf(
            getTreegridAriaProps({
              multiple: false,
              disabled: false,
              rowCount: controllerOf(state as TreegridView, options).getRowCount(),
              columnCount: undefined,
            })['aria-rowcount'],
          ),
        'aria-colcount': (state, options) => {
          const count = columnCountOf(state as TreegridView, options)
          return count == null ? undefined : String(count)
        },
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': (state, _, props) =>
          props['aria-labelledby'] ??
          (props['aria-label'] ? undefined : partsOf(state as TreegridView).captionId),
        'data-selectable': (_, options) => flag(options.selectable),
        'data-multiple': (_, options) => flag(options.multiple),
        'data-disabled': (_, options) => flag(options.disabled),
        'data-empty': (state, options) => flag(isTreegridEmpty(state as TreegridView, options)),
        'data-sorted': (state) => flag(sortOf(state as TreegridView) != null),
      },
      on: {
        keydown: (event, part) =>
          apiOf(part).controller.onKeyDown(eventAt(event as KeyboardEvent, part.el)),
      },
      bind: (el, part) => apiOf(part).attachRoot(el as HTMLElement, part),
      state: (state, options) => ({
        selectable: options.selectable,
        multiple: options.multiple,
        disabled: options.disabled,
        empty: isTreegridEmpty(state as TreegridView, options),
        sorted: sortOf(state as TreegridView) != null,
      }),
    }),
    caption: slot({
      props: { key: keyProp() },
      attrs: { id: (_, __, props) => `base-ui-${String(props.key)}` },
      bind: (el, part) => {
        const { box } = part.state as TreegridView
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
        section: /* @__PURE__ */ opt.value<TreegridSection>({ internal: true }),
        row: /* @__PURE__ */ opt.value<TreeRow | undefined>({
          doc: "A body row: the visible row Body's children function gives.",
        }),
        label: /* @__PURE__ */ opt.string({
          doc: 'The name typeahead and the announcements read for the row.',
        }),
        onAction: /* @__PURE__ */ opt.callback<(eventDetails: TreegridActionDetails) => void>({
          doc: 'Called when the row is activated.',
        }),
        index: /* @__PURE__ */ opt.number({
          doc: 'Virtualized only: the position among the visible rows.',
        }),
      },
      attrs: {
        role: 'row',
        'aria-level': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-level']),
        'aria-posinset': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-posinset']),
        'aria-setsize': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-setsize']),
        'aria-expanded': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-expanded']),
        'aria-selected': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-selected']),
        'aria-disabled': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-disabled']),
        'aria-busy': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-busy']),
        'aria-rowindex': (state, options, props) =>
          ariaOf(rowAriaOf(state as TreegridView, options, props)['aria-rowindex']),
        tabindex: (state, options, props) => {
          const part = rowPartOf(props)
          if (part.section !== 'body') return undefined
          return rowInfoOf(state as TreegridView, options, part).tabStop ? '0' : '-1'
        },
        'data-expanded': (state, options, props) =>
          flag(rowStateOf(state as TreegridView, options, { row: rowPartOf(props) }).expanded),
        'data-leaf': (state, options, props) =>
          flag(rowStateOf(state as TreegridView, options, { row: rowPartOf(props) }).leaf),
        'data-level': (state, options, props) => {
          const level = rowStateOf(state as TreegridView, options, { row: rowPartOf(props) }).level
          return level > 0 ? String(level) : undefined
        },
        'data-selected': (state, options, props) =>
          flag(rowInfoOf(state as TreegridView, options, rowPartOf(props)).selected),
        'data-disabled': (state, options, props) =>
          flag(rowInfoOf(state as TreegridView, options, rowPartOf(props)).disabled),
        'data-highlighted': (state, options, props) =>
          flag(rowInfoOf(state as TreegridView, options, rowPartOf(props)).highlighted),
        'data-loading': (state, options, props) =>
          flag(rowInfoOf(state as TreegridView, options, rowPartOf(props)).loading),
        'data-load-error': (state, options, props) =>
          flag(rowInfoOf(state as TreegridView, options, rowPartOf(props)).loadError),
      },
      on: {
        click: (event, part) =>
          apiOf(part).controller.onRowClick(part.el as HTMLElement, eventAt(event, part.el)),
      },
      bind: (el, part) => {
        const element = el as HTMLElement
        const { controller } = apiOf(part)
        const view = part.state as TreegridView
        const { parts, checks } = view.box
        const props = () => part.props as RowProps
        const key = String(props().key)
        const meta = (): TreegridRowMeta => {
          const current = props()
          return {
            section: current.section ?? 'body',
            value: current.row?.value,
            index: current.index,
            label: current.label,
            getRowHeader: () => parts.rowHeaders.get(key) ?? null,
            onAction: current.onAction,
          }
        }
        const unregister = controller.registerRow(element, meta)
        for (const cell of getRowCells(element)) controller.cellChanged(cell)
        const release = keep(view, parts.rows, key, element)
        const signature = () => {
          const current = props()
          return [current.row?.value, current.index, current.section]
        }
        let last = signature()
        const check = () => {
          const options = part.options as TreegridOptions
          const current = props()
          checkTreegridRow({
            section: current.section ?? 'body',
            hasRow: current.row != null,
            hasRowHeader: parts.rowHeaders.has(key),
            virtualized: isVirtualized(part.state as TreegridView, options),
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
          for (const cell of getRowCells(element)) controller.cellChanged(cell)
          if (controller.changes !== changes) view.box.bump?.()
        })
        return () => {
          stop?.()
          checks.delete(`row:${key}`)
          unregister()
          release()
        }
      },
      state: (state, options, props) =>
        rowStateOf(state as TreegridView, options, { row: rowPartOf(props) }),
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
          getTreegridColumnSort(state as TreegridView, (props as CellProps).column) ?? undefined,
        'data-sortable': (state, _, props) =>
          flag(partsOf(state as TreegridView).triggers.has(String(props.key))),
        'data-sort-direction': (state, _, props) =>
          getTreegridColumnSort(state as TreegridView, (props as CellProps).column) ?? undefined,
      },
      bind: (el, part) => {
        const release = COLUMN_HEADER.bind(el, part)
        const view = part.state as TreegridView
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
        sortable: partsOf(state as TreegridView).triggers.has(String(props.key)),
        sortDirection: getTreegridColumnSort(state as TreegridView, (props as CellProps).column),
        highlighted: cellInfoOf(state as TreegridView, options, props.key).highlighted,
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
        style: (state, options, props) => {
          const level = rowStateOf(state as TreegridView, options, props).level
          return level > 0 ? styleToString(getTreegridRowHeaderStyle(level)) : undefined
        },
      },
      present: (state, options, props) => !isWindowedOut(state as TreegridView, options, props),
      instant: true,
      bind: (el, part) => {
        const release = ROW_HEADER.bind(el, part)
        const row = (part.props as CellProps).row
        if (!row || row.placeholder) return release
        const view = part.state as TreegridView
        const stopKeep = keep(view, view.box.parts.rowHeaders, row.key, el as HTMLElement)
        return () => {
          stopKeep()
          release()
        }
      },
      state: (state, options, props) => ({
        ...rowCellState(state as TreegridView, options, props),
        level: rowStateOf(state as TreegridView, options, props).level,
      }),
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
      present: (state, options, props) => !isWindowedOut(state as TreegridView, options, props),
      instant: true,
      bind: CELL.bind,
      state: (state, options, props) => rowCellState(state as TreegridView, options, props),
    }),
    rowToggle: slot({
      props: {
        key: keyProp(),
        row: rowProp(),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to render the toggle on leaf rows too, for alignment.',
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        'data-expanded': (state, options, props) =>
          flag(rowStateOf(state as TreegridView, options, props).expanded),
        'data-leaf': (state, options, props) =>
          flag(rowStateOf(state as TreegridView, options, props).leaf),
        'data-loading': (state, options, props) =>
          flag(rowStateOf(state as TreegridView, options, props).loading),
      },
      on: {
        click: (event, part) => {
          const row = (part.props as CellProps).row
          const view = part.state as TreegridView
          if (rowStateOf(view, part.options as TreegridOptions, { row }).leaf) return
          apiOf(part).controller.onToggleClick(
            row ? (view.box.parts.rows.get(row.key) ?? null) : null,
            eventAt(event, part.el),
          )
        },
      },
      bind: (el, part) => apiOf(part).controller.registerToggle(el as HTMLElement),
      present: (state, options, props) =>
        Boolean(props.keepMounted) || !rowStateOf(state as TreegridView, options, props).leaf,
      state: (state, options, props) => {
        const current = rowStateOf(state as TreegridView, options, props)
        return { expanded: current.expanded, leaf: current.leaf, loading: current.loading }
      },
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
          getTreegridColumnSort(state as TreegridView, headerOf(props)?.column) ?? undefined,
        'data-disabled': (_, options, props) => flag(props.disabled || options.disabled),
      },
      on: {
        click: (event, part) => {
          const props = part.props as TriggerProps
          const options = part.options as TreegridOptions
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
        checkTreegridSortTrigger(header?.column)
        if (!header) return undefined
        return keep(
          part.state as TreegridView,
          (part.state as TreegridView).box.parts.triggers,
          header.key,
          el as HTMLElement,
        )
      },
      state: (state, options, props) => ({
        sortDirection: getTreegridColumnSort(state as TreegridView, headerOf(props)?.column),
        disabled: Boolean(props.disabled) || options.disabled,
      }),
    }),
    sortIndicator: slot({
      props: { key: keyProp(), header: headerProp() },
      attrs: {
        'aria-hidden': 'true',
        'data-sort-direction': (state, _, props) =>
          getTreegridColumnSort(state as TreegridView, headerOf(props)?.column) ?? undefined,
      },
      state: (state, _, props) => ({
        sortDirection: getTreegridColumnSort(state as TreegridView, headerOf(props)?.column),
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
      },
    }),
    selectAllCheckbox: slot({
      ...SELECT_ALL_CHECKBOX,
      bind: (_, part) => {
        const key = String((part.props as CheckboxProps).key)
        const { box } = part.state as TreegridView
        const check = () => checkTreegridSelectAll((part.options as TreegridOptions).multiple)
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
        checkbox: /* @__PURE__ */ opt.value<TreegridCheckboxPart | undefined>({ internal: true }),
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
          const info = getTreegridCheckboxInfo(state as TreegridView, options, props.checkbox)
          return flag(!info.indeterminate && info.checked)
        },
        'data-unchecked': (state, options, props) => {
          const info = getTreegridCheckboxInfo(state as TreegridView, options, props.checkbox)
          return flag(!info.indeterminate && !info.checked)
        },
        'data-indeterminate': (state, options, props) =>
          flag(
            getTreegridCheckboxInfo(state as TreegridView, options, props.checkbox).indeterminate,
          ),
        'data-disabled': (state, options, props) =>
          flag(getTreegridCheckboxInfo(state as TreegridView, options, props.checkbox).disabled),
        'data-starting-style': (_, __, props) => flag(props.transitionStatus === 'starting'),
        'data-ending-style': (_, __, props) => flag(props.transitionStatus === 'ending'),
      },
      present: (state, options, props) => {
        if (props.keepMounted) return true
        const info = getTreegridCheckboxInfo(state as TreegridView, options, props.checkbox)
        return info.checked || info.indeterminate
      },
      state: (state, options, props) => {
        const info = getTreegridCheckboxInfo(state as TreegridView, options, props.checkbox)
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
      present: (state, options) => isTreegridEmpty(state as TreegridView, options),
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

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const treegridTags = {
  root: 'table',
  caption: 'caption',
  header: 'thead',
  body: 'tbody',
  footer: 'tfoot',
  row: 'tr',
  columnHeader: 'th',
  rowHeader: 'th',
  cell: 'td',
  rowToggle: 'span',
  sortTrigger: 'button',
  sortIndicator: 'span',
  rowCheckbox: 'span',
  selectAllCheckbox: 'span',
  checkboxIndicator: 'span',
  empty: 'tr',
  status: 'div',
} as const

const treegridColumn = (index: number) => ({ columnIndex: { when: 'columns', value: index } })

const treegridIndicator = (): PartNode => ({ part: 'CheckboxIndicator' })

export const treegridTree: PartTree = {
  component: 'Treegrid',
  root: {
    part: 'Root',
    options: true,
    calls: { getItemChildren: { map: { src: ['index.ts'] } } },
    bind: {
      'aria-label': { when: '!caption', value: 'Files' },
      selectable: 'selectable',
      multiple: 'multiple',
      columnCount: { when: 'columns', value: 2 },
      items: { when: 'empty', value: [], otherwise: ['src', 'README.md'] },
      defaultExpanded: { when: 'expanded', value: ['src'] },
      defaultValue: { from: 'selection', list: 'multiple' },
    },
    children: [
      { part: 'Caption', when: 'caption', children: ['Files'] },
      {
        part: 'Header',
        children: [
          {
            part: 'Row',
            children: [
              {
                part: 'ColumnHeader',
                props: { column: 'name' },
                bind: treegridColumn(0),
                children: [
                  {
                    part: 'SelectAllCheckbox',
                    when: ['checkboxes', 'multiple'],
                    children: [treegridIndicator()],
                  },
                  { part: 'SortTrigger', children: ['Name', { part: 'SortIndicator' }] },
                ],
              },
              { part: 'ColumnHeader', bind: treegridColumn(1), children: ['Size'] },
            ],
          },
        ],
      },
      {
        part: 'Body',
        fn: { args: ['$row'] },
        children: [
          {
            part: 'Row',
            bind: { row: '$row' },
            children: [
              {
                part: 'RowHeader',
                bind: treegridColumn(0),
                children: [
                  { part: 'RowToggle' },
                  { part: 'RowCheckbox', when: 'checkboxes', children: [treegridIndicator()] },
                  { read: '$row.value' },
                ],
              },
              { part: 'Cell', bind: treegridColumn(1), children: ['1 KB'] },
            ],
          },
        ],
      },
    ],
  },
}
