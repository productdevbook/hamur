import {
  REASONS,
  compareItemEquality,
  createChangeEventDetails,
  createGenericEventDetails,
  getDataTableAnnouncement,
  getDataTableKeyMove,
  getDataTableNextSort,
  getDataTableSelectAllState,
  getDataTableTargetCell,
  isListboxItemSelected,
  stringifyAsLabel,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  DataTableAnnouncement,
  DataTableLabels,
  DataTableMove,
  DataTableSection,
  DataTableSort,
  DataTableSortDirection,
  ItemEqualityComparer,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Timeout } from './popups/timeout'
import { isEditableTarget } from './editable-target'
import {
  TabEntry,
  getItemControls,
  getTabbableOutside,
  handleItemTab,
  isInsideControl,
} from './item-controls'
import { RowSelection } from './row-selection'
import type { RowSelectionEvent, RowSelectionView } from './row-selection'
import { LiveStatus } from './live-status'
import { findVirtualizerHandle } from './virtualizer-host'
import type { VirtualizerHandle } from './virtualizer-host'

/**
 * The DOM glue of Data Table: the registry of mounted rows by section, the cells of each row (its
 * cell children), the cell-target rule, the roving tab stop of grid mode and its fallback when
 * rows change, Open UI `itemcontrols` at cell level, the grid keys, presses, `onAction`, row
 * selection through checkboxes, keys and presses, sorting, virtualized rows, the status region and
 * the development warnings. The adapters hold `sort` and `value` and render what the snapshots say.
 */

/** What caused a value change or an action. */
export type DataTableCommitReason = 'pointer' | 'keyboard'

export interface DataTableHighlightDetails {
  reason: 'keyboard'
  /** The index of the row in `rows`. */
  index: number
  event: Event | undefined
}

/** The details `onAction` receives. */
export interface DataTableActionDetails {
  reason: DataTableCommitReason
  event: Event
}

/** What a mounted row tells the controller about itself. */
export interface DataTableRowMeta {
  section: DataTableSection
  /** The row's value; `undefined` in the header and footer. */
  value: unknown
  disabled: boolean
  /** The Row's own `selectable`. */
  selectable: boolean
  /** The position in `rows` (virtualized). */
  index?: number | undefined
  /** The `label` prop. */
  label?: string | undefined
  /** The RowHeader of the row. */
  getRowHeader(): HTMLElement | null
  onAction?: ((eventDetails: DataTableActionDetails) => void) | undefined
}

/** What a mounted ColumnHeader tells the controller, for the sort announcement. */
export interface DataTableColumnMeta {
  column: string | undefined
  label?: string | undefined
  /** The text of its SortTrigger, `null` without one. */
  getTriggerText(): string | null
}

export interface DataTableControllerParams {
  grid: boolean
  selectable: boolean
  multiple: boolean
  disallowEmptySelection: boolean
  selectOnPress: boolean
  disabled: boolean
  direction: 'ltr' | 'rtl'
  allowUnsorted: boolean
  isRowEqualToValue: ItemEqualityComparer
  rows?: readonly unknown[] | undefined
  virtualized?: boolean | undefined
  isRowDisabled?: ((row: any) => boolean) | undefined
  labels: DataTableLabels
  locale?: Intl.LocalesArgument | undefined
  onRowHighlighted?: ((row: unknown, details: DataTableHighlightDetails) => void) | undefined
  /** The total columns when they are windowed or sparse (`columnCount`): rows may differ then. */
  getColumnCount?: (() => number | undefined) | undefined
  getValue(): unknown
  /** Reports a new value; returns whether it was applied (not canceled). */
  commit(value: unknown, reason: DataTableCommitReason, event: Event): boolean
  getSort(): DataTableSort
  /** Reports a new sort; returns whether it was applied. */
  commitSort(sort: DataTableSort, event: Event): boolean
}

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface DataTableKeyboardEvent {
  key: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
  defaultPrevented?: boolean | undefined
  nativeEvent?: Event | undefined
  preventDefault(): void
}

/** What a row renders. */
export interface DataTableRowInfo {
  /** Whether the row takes selection (grid mode writes `aria-selected` on it). */
  selectable: boolean
  selected: boolean
  disabled: boolean
  /** Grid mode: focus is in one of its cells. */
  highlighted: boolean
  /** The 1-based `aria-rowindex` of a virtualized table. */
  rowIndex: number | undefined
}

/** What a cell renders. */
export interface DataTableCellInfo {
  /** Grid mode: the cell is its own focus target, so it takes a `tabindex`. */
  focusable: boolean
  tabStop: boolean
  highlighted: boolean
}

/** What a row or select-all checkbox renders. */
export interface DataTableCheckboxInfo {
  checked: boolean
  indeterminate: boolean
  disabled: boolean
}

interface RowRegistration {
  element: HTMLElement
  getMeta(): DataTableRowMeta
}

/** A row of the grid's navigation: mounted, or a virtualized body row that is not. */
interface GridRow {
  section: DataTableSection
  element: HTMLElement | null
  value: unknown
  /** The position in the body (in `rows` when virtualized), `-1` in the header and footer. */
  bodyIndex: number
  /** The position in its section. */
  position: number
}

/** The remembered tab stop: a row (by value in the body, by position elsewhere) and a column. */
interface Remembered {
  section: DataTableSection
  value: unknown
  position: number
  column: number
  bodyIndex: number
}

/** Inputs that take no arrow keys or text, so the cell's keys work from them (decision 30). */
const NON_EDITABLE_INPUT_TYPES = ['checkbox', 'button', 'submit', 'reset', 'image', 'file', 'color']

const CELL_ROLES = new Set(['columnheader', 'rowheader', 'cell', 'gridcell'])

const SECTION_ORDER: Record<DataTableSection, number> = { header: 0, body: 1, footer: 2 }

const SELECTION_MOVES = new Set<DataTableMove>([
  'up',
  'down',
  'pageUp',
  'pageDown',
  'first',
  'last',
])

function isCellElement(element: Element) {
  return CELL_ROLES.has(element.getAttribute('role') ?? '')
}

/** The cells of a row: its cell children in document order. */
export function getDataTableRowCells(row: Element): HTMLElement[] {
  return Array.from(row.children).filter(isCellElement) as HTMLElement[]
}

export class DataTableController {
  private rowRegistrations = new Map<HTMLElement, RowRegistration>()
  private columns = new Map<HTMLElement, () => DataTableColumnMeta>()
  /** The measured cells: whether each is its own focus target. */
  private cellTargets = new Map<HTMLElement, boolean>()
  private listeners = new Set<() => void>()
  private revision = 0
  private changeCount = 0
  private registryRevision = 0
  private notifyScheduled = false
  private ordered: RowRegistration[] = []
  private orderedRevision = -1
  private tabStopCache: {
    key: unknown[]
    value: { row: HTMLElement; column: number } | null
  } | null = null
  private remembered: Remembered | null = null
  /** The cell focus is on or inside. */
  private focusedCell: HTMLElement | null = null
  /** The row of `focusedCell`, which an adapter may have taken the cell out of before the row unregisters. */
  private focusedRow: HTMLElement | null = null
  private pending: { bodyIndex: number; column: number; restore: boolean } | null = null
  private pendingTimeout = new Timeout()
  private pendingObserver: MutationObserver | null = null
  private status = new LiveStatus()
  private root: HTMLElement | null = null
  private listening = false
  private lastSort: DataTableSort | undefined = undefined
  private tabEntry = new TabEntry((target, backward) => this.getEntryTarget(target, backward))
  private selection = new RowSelection<DataTableCommitReason>(() => {
    const params = this.getParams()
    return {
      multiple: params.multiple,
      disallowEmptySelection: params.disallowEmptySelection,
      comparer: params.isRowEqualToValue,
      getValue: params.getValue,
      commit: params.commit,
      announce: (event) => this.announceSelection(event),
    }
  })

  constructor(private readonly getParams: () => DataTableControllerParams) {}

  // -------------------------------------------------------------------------------------------
  // Store
  // -------------------------------------------------------------------------------------------

  /** Subscribes to the controller's state; the adapters read the snapshots again on a call. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Raised each time the registry, a cell's measure or the focused cell changes: what the parts
   * render besides the props, so a renderer that re-renders on a notification can skip one that
   * comes after it already rendered the change.
   */
  get changes() {
    return this.changeCount
  }

  /** The value, the sort or a prop changed: the parts read their snapshots again. */
  notify() {
    this.revision += 1
    for (const listener of Array.from(this.listeners)) {
      listener()
    }
  }

  /** Registry and measurement changes: one notification a microtask, however many came. */
  private scheduleNotify() {
    if (this.notifyScheduled) {
      return
    }
    this.notifyScheduled = true
    queueMicrotask(() => {
      this.notifyScheduled = false
      this.notify()
    })
  }

  dispose() {
    this.pendingTimeout.clear()
    this.unwatchPending()
    this.setRootElement(null)
  }

  // -------------------------------------------------------------------------------------------
  // Registry
  // -------------------------------------------------------------------------------------------

  /** Registers a mounted row; returns the cleanup for when it unmounts. */
  registerRow = (element: HTMLElement, getMeta: () => DataTableRowMeta) => {
    this.rowRegistrations.set(element, { element, getMeta })
    this.registryRevision += 1
    this.changeCount += 1
    if (this.pending) {
      this.pendingTimeout.start(0, () => this.flushPending())
    }
    this.scheduleNotify()
    return () => {
      const doc = ownerDocument(element)
      const wasFocused =
        contains(element, activeElement(doc)) ||
        (this.focusedCell != null &&
          (contains(element, this.focusedCell) || this.focusedRow === element))
      const meta = getMeta()
      const column = this.focusedCell
        ? this.getCellColumn(
            getDataTableRowCells(element),
            this.focusedCell,
            this.getColumnWindow() != null,
          )
        : -1
      this.rowRegistrations.delete(element)
      this.registryRevision += 1
      this.changeCount += 1
      if (wasFocused) {
        this.focusedCell = null
        this.focusedRow = null
        if (this.isVirtual() && meta.section === 'body') {
          if (!this.pending && meta.index != null) {
            this.pending = {
              bodyIndex: meta.index,
              column: Math.max(column, 0),
              restore: true,
            }
          }
        } else {
          queueMicrotask(() => this.focusAfterRemoval())
        }
      }
      this.scheduleNotify()
    }
  }

  /** A mounted row's meta changed (value, disabled, index): read it again. */
  rowChanged() {
    this.registryRevision += 1
    this.changeCount += 1
    this.scheduleNotify()
  }

  /** Rows may have moved in the DOM (a sort): the order is read again when next needed. */
  invalidateOrder() {
    this.orderedRevision = -1
  }

  /** Registers a ColumnHeader, for the column name the sort announcement reads. */
  registerColumn(element: HTMLElement, getMeta: () => DataTableColumnMeta) {
    this.columns.set(element, getMeta)
    return () => {
      this.columns.delete(element)
    }
  }

  /**
   * Measures a cell after it rendered: whether it is its own focus target (it does not hold
   * exactly one tabbable, non-editable control). Call it after every render of a cell.
   */
  cellChanged(cell: HTMLElement) {
    const own = this.getCellTarget(cell) === cell
    if (this.cellTargets.get(cell) !== own) {
      this.cellTargets.set(cell, own)
      this.changeCount += 1
      this.scheduleNotify()
    }
  }

  cellRemoved(cell: HTMLElement) {
    this.cellTargets.delete(cell)
  }

  private isVirtual() {
    const params = this.getParams()
    return Boolean(params.virtualized) && params.rows != null
  }

  /** Waits for the pending cell of a windowed column: it mounts in a row that is already registered. */
  private watchPending() {
    const root = this.root
    if (this.pendingObserver || !root) {
      return
    }
    const win = ownerWindow(root)
    if (typeof win.MutationObserver !== 'function') {
      return
    }
    this.pendingObserver = new win.MutationObserver(() => {
      if (!this.pending) {
        this.unwatchPending()
        return
      }
      this.pendingTimeout.start(0, () => this.flushPending())
    })
    this.pendingObserver.observe(root, { childList: true, subtree: true })
  }

  private unwatchPending() {
    this.pendingObserver?.disconnect()
    this.pendingObserver = null
  }

  /** The Virtualizer that windows the body's columns, when it does. */
  private getColumnWindow(): VirtualizerHandle | null {
    if (!this.isVirtual()) {
      return null
    }
    for (const entry of this.getSection('body')) {
      const handle = findVirtualizerHandle(entry.element.parentElement, this.root)
      if (handle) {
        return handle.enabled && handle.columnCount != null ? handle : null
      }
    }
    return null
  }

  /** The column of a cell: its `aria-colindex` once columns are windowed, else its position. */
  private getCellColumn(cells: HTMLElement[], cell: HTMLElement, windowed: boolean) {
    const position = cells.indexOf(cell)
    if (!windowed || position === -1) {
      return position
    }
    const column = Number(cell.getAttribute('aria-colindex'))
    return column >= 1 ? column - 1 : position
  }

  /** The cell of a row at a column: by column once columns are windowed, else by clamped position. */
  private findCellAt(cells: HTMLElement[], column: number, windowed: boolean) {
    if (windowed) {
      return cells.find((cell) => this.getCellColumn(cells, cell, true) === column)
    }
    return cells[Math.min(column, cells.length - 1)]
  }

  private matches(a: unknown, b: unknown) {
    return (
      a !== undefined &&
      b !== undefined &&
      compareItemEquality(a, b, this.getParams().isRowEqualToValue)
    )
  }

  private getOrdered() {
    if (this.orderedRevision === this.registryRevision) {
      return this.ordered
    }
    const list = Array.from(this.rowRegistrations.values()).filter(
      (entry) => entry.element.isConnected,
    )
    list.sort((a, b) => {
      const section = SECTION_ORDER[a.getMeta().section] - SECTION_ORDER[b.getMeta().section]
      if (section !== 0) {
        return section
      }
      return a.element === b.element
        ? 0
        : a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1
    })
    this.ordered = list
    this.orderedRevision = this.registryRevision
    return list
  }

  private getSection(section: DataTableSection) {
    return this.getOrdered().filter((entry) => entry.getMeta().section === section)
  }

  /** Whether the body has no rows: `rows` when virtualized, else the registry (`false` before it). */
  isEmpty(registered: boolean) {
    if (this.isVirtual()) {
      return this.getParams().rows!.length === 0
    }
    return registered ? this.getSection('body').length === 0 : false
  }

  private findRow(target: EventTarget | null): RowRegistration | undefined {
    for (let node = target as Node | null; node && node !== this.root; node = node.parentNode) {
      const entry = this.rowRegistrations.get(node as HTMLElement)
      if (entry) {
        return entry
      }
    }
    return undefined
  }

  /** The cell `target` is in, with its row: only cells of registered rows (never `Empty`). */
  private findCell(target: EventTarget | null) {
    for (
      let node = target as Element | null;
      node && node !== this.root;
      node = node.parentElement
    ) {
      const parent = node.parentElement
      const entry = parent ? this.rowRegistrations.get(parent) : undefined
      if (entry && isCellElement(node)) {
        return { entry, cell: node as HTMLElement }
      }
    }
    return undefined
  }

  private isInNested(element: Element) {
    const nested =
      typeof element.closest === 'function'
        ? element.closest('[role="grid"],[role="table"],[role="treegrid"]')
        : null
    return nested != null && nested !== this.root
  }

  private isRowDisabled(meta: DataTableRowMeta) {
    const params = this.getParams()
    return (
      params.disabled ||
      meta.disabled ||
      Boolean(meta.section === 'body' && params.rows && params.isRowDisabled?.(meta.value))
    )
  }

  private canSelect(meta: DataTableRowMeta) {
    const params = this.getParams()
    return (
      params.selectable && meta.section === 'body' && meta.selectable && !this.isRowDisabled(meta)
    )
  }

  private isSelected(value: unknown) {
    const params = this.getParams()
    return isListboxItemSelected(
      params.getValue(),
      value,
      params.multiple,
      params.isRowEqualToValue,
    )
  }

  // -------------------------------------------------------------------------------------------
  // Views
  // -------------------------------------------------------------------------------------------

  /** The body rows selection works on: all of `rows` when given, else the mounted ones. */
  private createBodyView(): RowSelectionView & { element(index: number): HTMLElement | null } {
    const params = this.getParams()
    const body = this.getSection('body')
    if (!params.rows) {
      return {
        count: body.length,
        value: (index) => body[index].getMeta().value,
        selectable: (index) => this.canSelect(body[index].getMeta()),
        indexOf: (value) => body.findIndex((entry) => this.matches(entry.getMeta().value, value)),
        element: (index) => body[index]?.element ?? null,
      }
    }
    const rows = params.rows
    const mounted = new Map<number, RowRegistration>()
    for (const entry of body) {
      const index = this.resolveIndex(entry)
      if (index !== -1) {
        mounted.set(index, entry)
      }
    }
    return {
      count: rows.length,
      value: (index) => rows[index],
      selectable: (index) => {
        const meta = mounted.get(index)?.getMeta()
        if (meta) {
          return this.canSelect(meta)
        }
        return params.selectable && !params.disabled && !params.isRowDisabled?.(rows[index])
      },
      indexOf: (value) => rows.findIndex((row) => this.matches(row, value)),
      element: (index) => mounted.get(index)?.element ?? null,
    }
  }

  /** The position of a body row in `rows`: its `index`, else found by value. */
  private resolveIndex(entry: RowRegistration) {
    const meta = entry.getMeta()
    if (meta.index != null) {
      return meta.index
    }
    const params = this.getParams()
    return (params.rows ?? []).findIndex((row) => this.matches(row, meta.value))
  }

  /** Every row of the grid in order: header, body (all of `rows` when virtualized), footer. */
  private getGridRows(): GridRow[] {
    const result: GridRow[] = []
    const push = (section: DataTableSection, entries: RowRegistration[]) => {
      entries.forEach((entry, position) =>
        result.push({
          section,
          element: entry.element,
          value: entry.getMeta().value,
          bodyIndex: -1,
          position,
        }),
      )
    }
    push('header', this.getSection('header'))
    if (this.isVirtual()) {
      const view = this.createBodyView()
      for (let index = 0; index < view.count; index += 1) {
        result.push({
          section: 'body',
          element: view.element(index),
          value: view.value(index),
          bodyIndex: index,
          position: index,
        })
      }
    } else {
      this.getSection('body').forEach((entry, index) =>
        result.push({
          section: 'body',
          element: entry.element,
          value: entry.getMeta().value,
          bodyIndex: index,
          position: index,
        }),
      )
    }
    push('footer', this.getSection('footer'))
    return result
  }

  // -------------------------------------------------------------------------------------------
  // Cells and the tab stop
  // -------------------------------------------------------------------------------------------

  /**
   * The focus target of a cell: its only tabbable descendant when it has exactly one and it is
   * not editable, else the cell. A disabled row's cells are always their own targets.
   */
  private getCellTarget(cell: HTMLElement): HTMLElement {
    const entry = cell.parentElement ? this.rowRegistrations.get(cell.parentElement) : undefined
    if (entry && this.isRowDisabled(entry.getMeta())) {
      return cell
    }
    const controls = this.getControls(cell)
    if (
      controls.length === 1 &&
      !isEditableTarget(controls[0], cell, { allowInputTypes: NON_EDITABLE_INPUT_TYPES })
    ) {
      return controls[0]
    }
    return cell
  }

  /** A cell's controls: its tabbable descendants, minus those of a nested grid or table. */
  private getControls(cell: HTMLElement) {
    return getItemControls(cell, (element) => this.isInNested(element))
  }

  /** The cell holding the tab stop, as a row element and a column position. */
  private getTabStop(): { row: HTMLElement; column: number } | null {
    const params = this.getParams()
    if (!params.grid || params.disabled) {
      return null
    }
    const key = [
      this.revision,
      this.registryRevision,
      params.getValue(),
      params.rows,
      params.virtualized,
      params.selectable,
      params.multiple,
      params.isRowEqualToValue,
    ]
    if (
      this.tabStopCache &&
      key.every((entry, index) => Object.is(entry, this.tabStopCache!.key[index]))
    ) {
      return this.tabStopCache.value
    }
    const value = this.resolveTabStop()
    this.tabStopCache = { key, value }
    return value
  }

  private resolveTabStop(): { row: HTMLElement; column: number } | null {
    const params = this.getParams()
    const rows = this.getGridRows()
    const windowed = this.getColumnWindow() != null
    const at = (row: GridRow | undefined, column: number) => {
      if (!row?.element) {
        return null
      }
      const cells = getDataTableRowCells(row.element)
      if (cells.length === 0) {
        return null
      }
      const cell = windowed ? this.findCellAt(cells, column, true) : undefined
      return {
        row: row.element,
        column: cell ? cells.indexOf(cell) : Math.min(column, cells.length - 1),
      }
    }
    const remembered = this.remembered
    if (remembered) {
      const found =
        remembered.section === 'body'
          ? rows.find((row) => row.section === 'body' && this.matches(row.value, remembered.value))
          : rows.find(
              (row) => row.section === remembered.section && row.position === remembered.position,
            )
      if (found) {
        remembered.bodyIndex = found.bodyIndex
        return at(found, remembered.column)
      }
      if (remembered.section === 'body') {
        const body = rows.filter((row) => row.section === 'body')
        if (this.isVirtual() && params.rows!.some((row) => this.matches(row, remembered.value))) {
          return null
        }
        if (body.length > 0) {
          const replacement = body[Math.min(remembered.bodyIndex, body.length - 1)]
          return at(replacement, remembered.column)
        }
        return at(rows[0], 0)
      }
    }
    let first: GridRow | undefined
    if (params.selectable) {
      first = rows.find(
        (row) => row.section === 'body' && row.element != null && this.isSelected(row.value),
      )
    }
    first ??= rows.find((row) => row.section === 'body' && row.element != null)
    first ??= rows.find((row) => row.element != null)
    return at(first, 0)
  }

  /** The element that takes focus for the tab stop: the cell's target. */
  getTabStopTarget(): HTMLElement | null {
    const stop = this.getTabStop()
    if (!stop) {
      return null
    }
    const cell = getDataTableRowCells(stop.row)[stop.column]
    return cell ? this.getCellTarget(cell) : null
  }

  /** What a row renders. `own` is the Row's section, value, `disabled` and `selectable`. */
  getRowInfo(
    element: HTMLElement | null,
    own: {
      section: DataTableSection
      value: unknown
      disabled: boolean
      selectable: boolean
      index?: number | undefined
    },
  ): DataTableRowInfo {
    const params = this.getParams()
    const inBody = own.section === 'body'
    const disabled =
      params.disabled ||
      own.disabled ||
      Boolean(inBody && params.rows && params.isRowDisabled?.(own.value))
    const selectable = params.selectable && inBody && own.selectable
    return {
      selectable: selectable && !disabled,
      selected: selectable && this.isSelected(own.value),
      disabled,
      highlighted:
        params.grid &&
        element != null &&
        this.focusedCell != null &&
        this.focusedCell.parentElement === element,
      rowIndex: this.getRowIndex(element, own.section, own.index),
    }
  }

  private getRowIndex(
    element: HTMLElement | null,
    section: DataTableSection,
    index: number | undefined,
  ) {
    if (!this.isVirtual()) {
      return undefined
    }
    const headerCount = this.getSection('header').length
    const bodyCount = this.getParams().rows!.length
    if (section === 'body') {
      return index == null ? undefined : headerCount + index + 1
    }
    const position = element
      ? this.getSection(section).findIndex((entry) => entry.element === element)
      : -1
    if (position === -1) {
      return undefined
    }
    return section === 'header' ? position + 1 : headerCount + bodyCount + position + 1
  }

  /** The `aria-rowcount` of a virtualized table: header rows, `rows` and footer rows. */
  getRowCount() {
    if (!this.isVirtual()) {
      return undefined
    }
    return (
      this.getSection('header').length +
      this.getParams().rows!.length +
      this.getSection('footer').length
    )
  }

  /** What a cell renders. */
  getCellInfo(cell: HTMLElement | null): DataTableCellInfo {
    const params = this.getParams()
    if (!cell || !params.grid || !cell.parentElement) {
      return { focusable: false, tabStop: false, highlighted: false }
    }
    if (!this.rowRegistrations.has(cell.parentElement)) {
      return { focusable: false, tabStop: false, highlighted: false }
    }
    const stop = this.getTabStop()
    const tabStop =
      stop != null &&
      cell.parentElement === stop.row &&
      getDataTableRowCells(stop.row)[stop.column] === cell
    return {
      focusable: !params.disabled && this.cellTargets.get(cell) === true,
      tabStop,
      highlighted: this.focusedCell === cell,
    }
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  /** Registers the table element; in grid mode its focus is tracked and Tab entries land on the tab stop. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root && this.listening === Boolean(element && this.getParams().grid)) {
      return
    }
    if (this.root && this.listening) {
      this.root.removeEventListener('focusin', this.handleFocusIn)
      this.root.removeEventListener('focusout', this.handleFocusOut)
      this.tabEntry.setRoot(null)
    }
    this.root = element
    this.listening = Boolean(element && this.getParams().grid)
    if (element && this.listening) {
      element.addEventListener('focusin', this.handleFocusIn)
      element.addEventListener('focusout', this.handleFocusOut)
      this.tabEntry.setRoot(element)
    }
  }

  /** `grid` changed: listeners are added in grid mode only. */
  syncMode() {
    this.setRootElement(this.root)
    this.notify()
  }

  private getEntryTarget(target: Element, backward: boolean): HTMLElement | null {
    if (!this.findCell(target) || this.isInNested(target)) {
      return null
    }
    if (this.getParams().disabled) {
      return getTabbableOutside(this.root!, backward ? -1 : 1)
    }
    return this.getTabStopTarget()
  }

  private handleFocusIn = (event: FocusEvent) => {
    this.invalidateOrder()
    const target = getTarget(event) as Element | null
    if (this.tabEntry.isRedirected(target)) {
      return
    }
    if (!target || this.isInNested(target)) {
      return
    }
    const found = this.findCell(target)
    if (!found) {
      this.setFocusedCell(null)
      return
    }
    this.pending = null
    const meta = found.entry.getMeta()
    const position = this.getSection(meta.section).findIndex(
      (entry) => entry.element === found.entry.element,
    )
    const column = this.getCellColumn(
      getDataTableRowCells(found.entry.element),
      found.cell,
      this.getColumnWindow() != null,
    )
    this.remembered = {
      section: meta.section,
      value: meta.value,
      position,
      column: Math.max(column, 0),
      bodyIndex: meta.section === 'body' ? (meta.index ?? position) : -1,
    }
    this.tabStopCache = null
    this.setFocusedCell(found.cell, true)
  }

  private handleFocusOut = (event: FocusEvent) => {
    const related = event.relatedTarget as Element | null
    if (contains(this.root, related)) {
      return
    }
    if (related == null) {
      // A focused row that is removed blurs while still attached: leave only when focus did not
      // come back into the table.
      queueMicrotask(() => {
        if (!this.root || !contains(this.root, activeElement(ownerDocument(this.root)))) {
          this.setFocusedCell(null)
        }
      })
      return
    }
    this.setFocusedCell(null)
  }

  private setFocusedCell(cell: HTMLElement | null, force = false) {
    if (this.focusedCell === cell && !force) {
      return
    }
    this.focusedCell = cell
    this.focusedRow = cell?.parentElement ?? null
    this.changeCount += 1
    this.notify()
  }

  private focusElement(element: HTMLElement) {
    element.focus({ preventScroll: true })
    element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  /** Focuses the cell at `column` of a grid row, or asks the app to mount a virtualized row. */
  private goTo(row: GridRow, column: number, event?: Event) {
    const columnWindow = this.getColumnWindow()
    if (!row.element) {
      if (this.isVirtual() && row.bodyIndex !== -1) {
        this.pending = { bodyIndex: row.bodyIndex, column, restore: false }
        if (columnWindow) {
          this.watchPending()
          columnWindow.scrollToColumn(column)
        }
        this.getParams().onRowHighlighted?.(row.value, {
          reason: 'keyboard',
          index: row.bodyIndex,
          event,
        })
      }
      return
    }
    this.pending = null
    const cells = getDataTableRowCells(row.element)
    const cell = this.findCellAt(cells, column, columnWindow != null)
    if (cell) {
      this.focusElement(this.getCellTarget(cell))
    } else if (columnWindow && row.bodyIndex !== -1) {
      this.pending = { bodyIndex: row.bodyIndex, column, restore: false }
      this.watchPending()
      columnWindow.scrollToColumn(column)
    }
  }

  private flushPending() {
    const pending = this.pending
    if (!pending) {
      return
    }
    const entry = this.getSection('body').find(
      (item) => this.resolveIndex(item) === pending.bodyIndex,
    )
    if (!entry) {
      return
    }
    const windowed = this.getColumnWindow() != null
    const cells = getDataTableRowCells(entry.element)
    const cell = this.findCellAt(cells, pending.column, windowed)
    if (!cell && windowed) {
      return
    }
    this.pending = null
    this.unwatchPending()
    const doc = ownerDocument(entry.element)
    const active = activeElement(doc)
    if (active && active !== doc.body && !(this.root && contains(this.root, active))) {
      return
    }
    if (!cell) {
      return
    }
    const target = this.getCellTarget(cell)
    if (pending.restore) {
      target.focus({ preventScroll: true })
    } else {
      this.focusElement(target)
    }
  }

  /** Focus was on a removed row: it moves to the tab stop when nothing else took it. */
  private focusAfterRemoval() {
    if (!this.root || !this.getParams().grid) {
      return
    }
    const doc = ownerDocument(this.root)
    const active = activeElement(doc)
    if (active && active !== doc.body) {
      return
    }
    this.tabStopCache = null
    const target = this.getTabStopTarget()
    if (target) {
      this.focusElement(target)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Selection and actions
  // -------------------------------------------------------------------------------------------

  private announceSelection(event: RowSelectionEvent) {
    this.announce(
      event.type === 'selected' || event.type === 'deselected'
        ? { type: event.type, name: this.getRowName(event.value) }
        : event,
    )
  }

  /** The name of a row: its RowHeader's text, else `label`, else its first cell's text. */
  getRowName(value: unknown) {
    const entry = this.getSection('body').find((item) => this.matches(item.getMeta().value, value))
    if (!entry) {
      return stringifyAsLabel(value, undefined)
    }
    const meta = entry.getMeta()
    const header = meta.getRowHeader()?.textContent?.trim()
    if (header) {
      return header
    }
    if (meta.label) {
      return meta.label
    }
    return getDataTableRowCells(entry.element)[0]?.textContent?.trim() ?? ''
  }

  /** One row's selection gesture: a range with `extend` in multiple mode, else a toggle. */
  private selectRow(
    meta: DataTableRowMeta,
    reason: DataTableCommitReason,
    event: Event,
    options: { extend: boolean; announce: boolean; clearSingle: boolean },
  ) {
    const params = this.getParams()
    if (options.extend && params.multiple && this.selection.hasAnchor) {
      const view = this.createBodyView()
      const index = view.indexOf(meta.value)
      if (index !== -1) {
        this.selection.selectRange(view, index, reason, event)
      }
      return
    }
    this.selection.toggle(meta.value, reason, event, {
      silent: !options.announce,
      clearSingle: options.clearSingle,
    })
  }

  private runAction(meta: DataTableRowMeta, reason: DataTableCommitReason, event: Event) {
    meta.onAction?.(createGenericEventDetails(reason, event) as DataTableActionDetails)
  }

  /** Whether a press ended with selected text inside the table (decision 25). */
  private hasTextSelection() {
    if (!this.root) {
      return false
    }
    const selection = ownerWindow(this.root).getSelection?.()
    if (!selection || selection.isCollapsed || selection.toString() === '') {
      return false
    }
    const node = selection.anchorNode
    const element = node && node.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null)
    return contains(this.root, element)
  }

  /** A click on a row: in grid mode focus its cell, then select (`selectOnPress`) or run `onAction`. */
  onRowClick(element: HTMLElement, rawEvent: any) {
    this.invalidateOrder()
    const event = toNativeEvent(rawEvent) as MouseEvent
    const entry = this.rowRegistrations.get(element)
    const target = (getTarget(event) ?? rawEvent.target) as Element | null
    if (!entry || !target || !contains(element, target) || this.isInNested(target)) {
      return
    }
    const found = this.findCell(target)
    if (isInsideControl(target, found?.cell ?? element)) {
      return
    }
    const params = this.getParams()
    if (params.disabled || this.hasTextSelection()) {
      return
    }
    const meta = entry.getMeta()
    if (params.grid) {
      if (found && !contains(found.cell, activeElement(ownerDocument(element)))) {
        this.getCellTarget(found.cell).focus({ preventScroll: true })
      }
    }
    if (this.isRowDisabled(meta) || meta.section !== 'body') {
      return
    }
    if (params.selectOnPress && this.canSelect(meta)) {
      this.selectRow(meta, 'pointer', event, {
        extend: event.shiftKey,
        announce: params.grid,
        clearSingle: true,
      })
      return
    }
    if (params.grid) {
      this.runAction(meta, 'pointer', event)
    }
  }

  /** A press or Space on a row's checkbox: toggles the row, Shift selects the range. */
  onRowCheckboxPress(rowElement: HTMLElement | null, rawEvent: any, reason: DataTableCommitReason) {
    const event = toNativeEvent(rawEvent)
    const entry = rowElement ? this.rowRegistrations.get(rowElement) : undefined
    if (!entry) {
      return
    }
    const meta = entry.getMeta()
    if (!this.canSelect(meta)) {
      return
    }
    const extend = Boolean((event as MouseEvent | KeyboardEvent).shiftKey)
    this.selectRow(meta, reason, event, { extend, announce: false, clearSingle: true })
  }

  /** A press or Space on the select-all checkbox. */
  onSelectAllPress(rawEvent: any, reason: DataTableCommitReason) {
    const params = this.getParams()
    if (!params.selectable || !params.multiple || params.disabled) {
      return
    }
    this.selection.selectAll(this.createBodyView(), reason, toNativeEvent(rawEvent))
  }

  /** What a row's checkbox renders. */
  getRowCheckboxInfo(
    own: { value: unknown; disabled: boolean; selectable: boolean },
    checkboxDisabled: boolean,
  ): DataTableCheckboxInfo {
    const params = this.getParams()
    const meta = { section: 'body' as const, ...own, getRowHeader: () => null }
    return {
      checked: params.selectable && own.selectable && this.isSelected(own.value),
      indeterminate: false,
      disabled: checkboxDisabled || !this.canSelect(meta),
    }
  }

  /** What the select-all checkbox renders: checked, mixed, or disabled when no row can be selected. */
  getSelectAllInfo(checkboxDisabled: boolean): DataTableCheckboxInfo {
    const params = this.getParams()
    const view = this.createBodyView()
    const itemValues: unknown[] = []
    const disabled: boolean[] = []
    let any = false
    for (let index = 0; index < view.count; index += 1) {
      itemValues.push(view.value(index))
      const selectable = view.selectable(index)
      disabled.push(!selectable)
      any ||= selectable
    }
    const value = params.getValue()
    const state = getDataTableSelectAllState({
      value: Array.isArray(value) ? value : [],
      itemValues,
      disabled,
      comparer: params.isRowEqualToValue,
    })
    return {
      checked: state === true,
      indeterminate: state === 'mixed',
      disabled: checkboxDisabled || !any || !params.multiple || !params.selectable,
    }
  }

  // -------------------------------------------------------------------------------------------
  // Sort
  // -------------------------------------------------------------------------------------------

  /** A press on a SortTrigger: reports the next sort. */
  onSortTriggerPress(
    column: string | undefined,
    firstDirection: DataTableSortDirection,
    rawEvent: any,
  ) {
    const params = this.getParams()
    if (column === undefined || params.disabled) {
      return
    }
    const next = getDataTableNextSort({
      sort: params.getSort(),
      column,
      firstDirection,
      allowUnsorted: params.allowUnsorted,
    })
    params.commitSort(next, toNativeEvent(rawEvent))
  }

  /**
   * Call after every commit with the current sort: a change after the first call is announced,
   * whatever changed it.
   */
  syncSort(sort: DataTableSort) {
    const previous = this.lastSort
    this.lastSort = sort
    if (previous === undefined) {
      return
    }
    if (
      (previous == null && sort == null) ||
      (previous != null &&
        sort != null &&
        previous.column === sort.column &&
        previous.direction === sort.direction)
    ) {
      return
    }
    if (sort == null) {
      this.announce({ type: 'unsorted' })
      return
    }
    this.announce({
      type: 'sorted',
      column: this.getColumnName(sort.column),
      direction: sort.direction,
    })
  }

  /** A column's name: its `label`, else its SortTrigger's text, else its header's text. */
  private getColumnName(column: string) {
    for (const [element, getMeta] of this.columns) {
      const meta = getMeta()
      if (meta.column !== column) {
        continue
      }
      if (meta.label) {
        return meta.label
      }
      const trigger = meta.getTriggerText()?.trim()
      if (trigger) {
        return trigger
      }
      return element.textContent?.trim() || column
    }
    return column
  }

  // -------------------------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------------------------

  /** The grid's keyboard, for a key on a cell or on a control inside one. */
  onKeyDown = (event: DataTableKeyboardEvent) => {
    this.invalidateOrder()
    const root = this.root
    const target = event.target as Element | null
    const params = this.getParams()
    if (!params.grid || event.defaultPrevented || !root || !target || !contains(root, target)) {
      return
    }
    if (this.isInNested(target)) {
      return
    }
    const found = this.findCell(target)
    if (!found) {
      return
    }
    const { entry, cell } = found
    const meta = entry.getMeta()
    const rowDisabled = this.isRowDisabled(meta)
    const cellTarget = this.getCellTarget(cell)
    const onTarget = target === cellTarget
    if (event.key === 'Tab') {
      this.handleTab(event, cell, cellTarget, target, rowDisabled)
      return
    }
    if (params.disabled) {
      return
    }
    if (!onTarget) {
      if (cellTarget === cell && !rowDisabled) {
        this.handleControlKey(event, entry, cell, target)
      }
      return
    }
    this.handleCellKey(event, entry, cell, cellTarget === cell)
  }

  private handleTab(
    event: DataTableKeyboardEvent,
    cell: HTMLElement,
    cellTarget: HTMLElement,
    target: Element,
    rowDisabled: boolean,
  ) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    const controlTarget = cellTarget !== cell
    handleItemTab(event, {
      root: this.root!,
      item: controlTarget ? cellTarget : cell,
      controls: controlTarget || rowDisabled ? [] : this.getControls(cell),
      target: controlTarget ? cellTarget : target,
      disabled: rowDisabled,
    })
  }

  private handleControlKey(
    event: DataTableKeyboardEvent,
    entry: RowRegistration,
    cell: HTMLElement,
    target: Element,
  ) {
    const params = this.getParams()
    const { key } = event
    const anyModifier = event.shiftKey || event.ctrlKey || event.metaKey || event.altKey
    if ((key === 'F2' || key === 'Escape') && !anyModifier) {
      event.preventDefault()
      this.focusElement(cell)
      return
    }
    if (
      anyModifier ||
      isEditableTarget(target, cell, { allowInputTypes: NON_EDITABLE_INPUT_TYPES })
    ) {
      return
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      this.moveFocus(entry, cell, key === 'ArrowDown' ? 'down' : 'up', toNativeEvent(event))
      return
    }
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') {
      return
    }
    const forward = (key === 'ArrowRight') !== (params.direction === 'rtl')
    const controls = this.getControls(cell)
    const index = controls.findIndex((control) => contains(control, target))
    if (forward) {
      if (index !== -1 && index + 1 < controls.length) {
        event.preventDefault()
        controls[index + 1].focus()
      }
      return
    }
    event.preventDefault()
    if (index > 0) {
      controls[index - 1].focus()
    } else {
      this.focusElement(cell)
    }
  }

  private handleCellKey(
    event: DataTableKeyboardEvent,
    entry: RowRegistration,
    cell: HTMLElement,
    ownCell: boolean,
  ) {
    const params = this.getParams()
    const meta = entry.getMeta()
    const native = toNativeEvent(event)
    const { key } = event
    const mod = event.ctrlKey || event.metaKey
    const noModifier = !mod && !event.shiftKey && !event.altKey
    const rowDisabled = this.isRowDisabled(meta)

    if (key === 'F2') {
      if (ownCell && noModifier && !rowDisabled) {
        const controls = this.getControls(cell)
        if (controls.length > 0) {
          event.preventDefault()
          controls[0].focus()
        }
      }
      return
    }
    if (mod && !event.shiftKey && !event.altKey && key.toLowerCase() === 'a') {
      if (params.multiple && params.selectable) {
        event.preventDefault()
        this.selection.selectAll(this.createBodyView(), 'keyboard', native)
      }
      return
    }
    if (key === ' ') {
      if (!ownCell || mod || event.altKey) {
        return
      }
      if (!this.canSelect(meta)) {
        return
      }
      event.preventDefault()
      if (event.shiftKey) {
        if (params.multiple) {
          const view = this.createBodyView()
          const index = view.indexOf(meta.value)
          if (index !== -1) {
            this.selection.selectRange(view, index, 'keyboard', native)
          }
        } else if (!this.isSelected(meta.value)) {
          this.selection.toggle(meta.value, 'keyboard', native)
        }
        return
      }
      this.selection.toggle(meta.value, 'keyboard', native)
      return
    }
    if (key === 'Enter') {
      if (!ownCell || !noModifier || rowDisabled) {
        return
      }
      const controls = this.getControls(cell)
      if (controls.length > 0) {
        event.preventDefault()
        controls[0].focus()
        return
      }
      if (meta.section === 'body' && meta.onAction) {
        event.preventDefault()
        this.runAction(meta, 'keyboard', native)
        return
      }
      if (this.canSelect(meta)) {
        event.preventDefault()
        this.selection.toggle(meta.value, 'keyboard', native)
      }
      return
    }
    const move = getDataTableKeyMove({ key, modifiers: event, direction: params.direction })
    if (move == null) {
      return
    }
    if (event.shiftKey) {
      if (
        !SELECTION_MOVES.has(move) ||
        !(params.multiple && params.selectable) ||
        meta.section !== 'body'
      ) {
        return
      }
      event.preventDefault()
      this.extendSelection(meta, cell, move, native)
      return
    }
    event.preventDefault()
    this.moveFocus(entry, cell, move, native)
  }

  private moveFocus(entry: RowRegistration, cell: HTMLElement, move: DataTableMove, event: Event) {
    const rows = this.getGridRows()
    const row = rows.findIndex((item) => item.element === entry.element)
    if (row === -1) {
      return
    }
    const cells = getDataTableRowCells(entry.element)
    const columnWindow = this.getColumnWindow()
    const column = this.getCellColumn(cells, cell, columnWindow != null)
    const target = getDataTableTargetCell({
      move,
      row,
      column,
      rowCount: rows.length,
      columnCount: columnWindow
        ? (this.getParams().getColumnCount?.() ?? columnWindow.columnCount!)
        : cells.length,
    })
    if (target) {
      this.goTo(rows[target.row], target.column, event)
    }
  }

  /** Shift with Up, Down, the Page keys or Ctrl+Home/End: move along the body and extend the range. */
  private extendSelection(
    meta: DataTableRowMeta,
    cell: HTMLElement,
    move: DataTableMove,
    event: Event,
  ) {
    const view = this.createBodyView()
    const from = view.indexOf(meta.value)
    if (from === -1 || view.count === 0) {
      return
    }
    const last = view.count - 1
    let to = from
    if (move === 'down') {
      to = Math.min(from + 1, last)
    } else if (move === 'up') {
      to = Math.max(from - 1, 0)
    } else if (move === 'pageDown') {
      to = Math.min(from + 10, last)
    } else if (move === 'pageUp') {
      to = Math.max(from - 10, 0)
    } else if (move === 'first') {
      to = 0
    } else if (move === 'last') {
      to = last
    }
    if (to === from && (move === 'up' || move === 'down')) {
      return
    }
    this.selection.ensureAnchor(meta.value)
    this.selection.selectRange(view, to, 'keyboard', event)
    const column = cell.parentElement
      ? this.getCellColumn(
          getDataTableRowCells(cell.parentElement),
          cell,
          this.getColumnWindow() != null,
        )
      : 0
    const rows = this.getGridRows()
    const row = rows.find((item) => item.section === 'body' && item.bodyIndex === to)
    if (row) {
      this.goTo(row, Math.max(column, 0), event)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Status
  // -------------------------------------------------------------------------------------------

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  private announce(announcement: DataTableAnnouncement) {
    const params = this.getParams()
    this.status.announce(getDataTableAnnouncement(announcement, params.labels, params.locale))
  }

  /**
   * The development warnings that look at the whole table after a commit: unequal rows and spans
   * in grid mode, and virtualized body rows whose `index` does not increase in document order.
   */
  checkTable() {
    if (process.env.NODE_ENV === 'production' || !this.root) {
      return
    }
    const params = this.getParams()
    const ordered = this.getOrdered()
    if (params.grid) {
      const counts = new Set(ordered.map((entry) => getDataTableRowCells(entry.element).length))
      if (counts.size > 1 && params.getColumnCount?.() == null) {
        warn(
          'A <DataTable.Root grid> has rows with different numbers of cells. Grid navigation ' +
            'moves by row and column, so every row must have the same cells; render an empty ' +
            'cell where a row has no value.',
        )
      }
      const spanned = ordered.some((entry) =>
        getDataTableRowCells(entry.element).some(
          (cell) =>
            Number(cell.getAttribute('colspan') ?? 1) > 1 ||
            Number(cell.getAttribute('rowspan') ?? 1) > 1,
        ),
      )
      if (spanned) {
        warn(
          'A <DataTable.Root grid> has a cell with `colSpan` or `rowSpan` above 1. A grid is ' +
            'navigated by row and column and must be rectangular; spans are supported in table ' +
            'mode only (and inside <DataTable.Empty>).',
        )
      }
    }
    if (params.virtualized) {
      const indexes = this.getSection('body').map((entry) => entry.getMeta().index)
      if (
        indexes.some(
          (index, position) =>
            index != null && position > 0 && (indexes[position - 1] ?? -1) >= index,
        )
      ) {
        warn(
          'The body rows of a virtualized <DataTable.Root> are not in the order of their ' +
            '`index`. Screen readers read rows in document order; render the rows in the DOM in ' +
            'their visual order.',
        )
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Event details
// ---------------------------------------------------------------------------------------------

/** The event details of a value change: `pointer` for a press, `keyboard` for a key. */
export function createDataTableChangeDetails(reason: DataTableCommitReason, event: Event) {
  return createChangeEventDetails(reason === 'pointer' ? REASONS.pointer : REASONS.keyboard, event)
}

/** The event details of a sort change: `trigger-press`. */
export function createDataTableSortChangeDetails(event: Event) {
  return createChangeEventDetails(REASONS.triggerPress, event)
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

const NAME_WARNING =
  'A Data Table has no accessible name. Add a <DataTable.Caption>, or `aria-label` or ' +
  '`aria-labelledby` to <DataTable.Root>, so screen readers can announce it.'

/** The development warning for a table without an accessible name, a tick after mount. */
export class DataTableNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the table (aria-label, aria-labelledby, the Caption). */
  check(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.timeout.clear()
      return
    }
    this.timeout.start(0, () => warn(NAME_WARNING))
  }

  dispose() {
    this.timeout.clear()
  }
}

/** The development warnings of the root's props. */
export function checkDataTableProps(options: {
  virtualized: boolean
  rows: readonly unknown[] | undefined
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.virtualized && options.rows == null) {
    warn(
      '<DataTable.Root virtualized> needs `rows`. A virtualized table renders only some body ' +
        'rows, so it needs every row value in order to count rows and navigate to the ones not ' +
        'rendered. Pass them as `rows`.',
    )
  }
}

/** The development warnings of a mounted row. */
export function checkDataTableRow(options: {
  section: DataTableSection
  grid: boolean
  selectable: boolean
  selectOnPress: boolean
  hasRowHeader: boolean
  hasCheckbox: boolean
  hasAction: boolean
  virtualized: boolean
  index: number | undefined
}) {
  if (process.env.NODE_ENV === 'production' || options.section !== 'body') {
    return
  }
  if (options.selectable && !options.hasRowHeader) {
    warn(
      'A row of a selectable <DataTable.Root> has no <DataTable.RowHeader>. Selection is ' +
        'announced and its checkbox named by the row header; render the cell that names the row ' +
        'as <DataTable.RowHeader>.',
    )
  }
  if (options.selectable && !options.grid && !options.hasCheckbox && !options.selectOnPress) {
    warn(
      'A row of a selectable <DataTable.Root> in table mode has no <DataTable.RowCheckbox>, and ' +
        '`selectOnPress` is off, so it cannot be selected. Add a RowCheckbox to the row.',
    )
  }
  if (options.hasAction && !options.grid) {
    warn(
      '<DataTable.Row onAction> runs in grid mode only. A table-mode row is not focusable, so ' +
        'its action would be pointer-only; use <DataTable.Root grid>, or a button in a cell.',
    )
  }
  if (options.virtualized && options.index == null) {
    warn(
      'A <DataTable.Row> in a virtualized table has no `index`. The table finds a row by its ' +
        "position in `rows`; pass the row's index as `index`.",
    )
  }
}

/** The development warning for a SortTrigger whose ColumnHeader has no `column`. */
export function checkDataTableSortTrigger(column: string | undefined) {
  if (process.env.NODE_ENV === 'production' || column !== undefined) {
    return
  }
  warn(
    'A <DataTable.ColumnHeader> holding a <DataTable.SortTrigger> has no `column`. The sort ' +
      'names the column it sorts; pass `column` to the ColumnHeader.',
  )
}

/** The development warning for a SelectAllCheckbox without `multiple`. */
export function checkDataTableSelectAll(multiple: boolean) {
  if (process.env.NODE_ENV === 'production' || multiple) {
    return
  }
  warn(
    '<DataTable.SelectAllCheckbox> needs <DataTable.Root multiple>. A single selection has ' +
      'nothing to select all of; remove the checkbox or set `multiple`.',
  )
}

/** The development warning for a cell without `columnIndex` in a table with `columnCount`. */
export function checkDataTableCell(
  columnCount: number | undefined,
  columnIndex: number | undefined,
) {
  if (process.env.NODE_ENV === 'production' || columnCount == null || columnIndex != null) {
    return
  }
  warn(
    'A cell of a <DataTable.Root columnCount> has no `columnIndex`. `aria-colindex` comes from ' +
      "each cell's `columnIndex`; pass the 0-based column index to every cell.",
  )
}
