import {
  REASONS,
  compareItemEquality,
  createChangeEventDetails,
  createGenericEventDetails,
  createTreeModelFromItems,
  createTreeValueMatcher,
  getDataTableNextSort,
  getDataTableSelectAllState,
  getTreeCheckedStates,
  getTreeModelRows,
  getTreeRemovalTarget,
  getTreeSelectedValues,
  getTreeSiblingsToExpand,
  getTreeTabStop,
  getTreegridAnnouncement,
  getTreegridKeyMove,
  getTreegridKeyTarget,
  isTreeNodeWithin,
  isTreegridRowSelected,
  normalizeTreeCascadeValue,
  toNativeEvent,
  toggleTreeChecked,
  toggleTreeCheckedAll,
} from '@hamur/ui-core'
import type {
  DataTableSection,
  DataTableSort,
  DataTableSortDirection,
  ItemEqualityComparer,
  TreeCascadeValue,
  TreeCheckedState,
  TreeModel,
  TreeNode,
  TreeRow,
  TreegridAnnouncement,
  TreegridFocus,
  TreegridKeyMove,
  TreegridLabels,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Timeout } from './popups/timeout'
import { Typeahead } from './popups/typeahead'
import { TabEntry, getTabbableOutside } from './item-controls'
import {
  getCellControls,
  getCellTarget,
  getRowCells,
  handleCellControlKey,
  isCellElement,
} from './cell-controls'
import { hasTextSelectionIn, isInsideControl } from './surface-press'
import { ChildLoader } from './child-loader'
import { RowSelection } from './row-selection'
import type { RowSelectionEvent, RowSelectionView } from './row-selection'
import { LiveStatus } from './live-status'

/**
 * The DOM glue of Treegrid: the body rows are the visible rows of a tree given as data (Tree's
 * model and rows), the header and footer rows are the mounted ones. The registry of mounted rows
 * and their cells, one roving tab stop over rows and cells (rows first), the keys of the rows and
 * the cells, Open UI `itemcontrols` at row and cell level, expansion with `loadChildren`
 * (`ChildLoader`), typeahead on rows, selection with Data Table's gestures and Tree's cascade,
 * sorting, virtualized rows, the status region and the development warnings.
 */

export type TreegridSection = DataTableSection

/** What caused a change or an action. */
export type TreegridCommitReason = 'pointer' | 'keyboard'

export interface TreegridHighlightDetails {
  reason: 'keyboard'
  /** The index of the row among the visible rows. */
  index: number
  event: Event | undefined
}

/** The details `onAction` receives. */
export interface TreegridActionDetails {
  reason: TreegridCommitReason
  event: Event
}

/** The extra fields of an expansion change's details. */
export interface TreegridExpandedChangeExtra {
  /** One toggle: the item and whether it opens. */
  item?: unknown
  open?: boolean | undefined
  /** Several items at once (`*`). */
  items?: unknown[] | undefined
}

export interface TreegridLoadChildrenOptions {
  signal: AbortSignal
}

/** What a mounted row tells the controller about itself. */
export interface TreegridRowMeta {
  section: TreegridSection
  /** The item of a body row; `undefined` in the header and footer. */
  value: unknown
  /** The `index` prop (virtualized). */
  index?: number | undefined
  /** The `label` prop. */
  label?: string | undefined
  /** The RowHeader of the row. */
  getRowHeader(): HTMLElement | null
  onAction?: ((eventDetails: TreegridActionDetails) => void) | undefined
}

/** What a mounted ColumnHeader tells the controller, for the sort announcement. */
export interface TreegridColumnMeta {
  column: string | undefined
  label?: string | undefined
  getTriggerText(): string | null
}

export interface TreegridControllerParams {
  items: readonly unknown[]
  getItemChildren?: ((item: any) => readonly unknown[] | null | undefined) | undefined
  itemToStringLabel?: ((item: any) => string) | undefined
  isItemEqualToValue: ItemEqualityComparer
  isItemDisabled?: ((item: any) => boolean) | undefined
  isItemSelectable?: ((item: any) => boolean) | undefined
  selectable: boolean
  multiple: boolean
  cascade: boolean
  cascadeValue: TreeCascadeValue
  disallowEmptySelection: boolean
  selectOnPress: boolean
  expandOnPress: boolean
  disabled: boolean
  direction: 'ltr' | 'rtl'
  virtualized: boolean
  loadChildren?:
    | ((
        item: any,
        options: TreegridLoadChildrenOptions,
      ) => Promise<readonly unknown[] | void> | unknown)
    | undefined
  onLoadChildrenError?: ((item: any, error: unknown) => void) | undefined
  labels: TreegridLabels
  locale?: Intl.LocalesArgument | undefined
  onRowHighlighted?: ((item: unknown, details: TreegridHighlightDetails) => void) | undefined
  /** The total columns (`columnCount`). */
  getColumnCount?: (() => number | undefined) | undefined
  getValue(): unknown
  /** Reports a new value; returns whether it was applied (not canceled). */
  commit(value: unknown, reason: TreegridCommitReason, event: Event): boolean
  getExpanded(): readonly unknown[]
  /** Reports a new expansion; returns whether it was applied. */
  commitExpanded(
    expanded: unknown[],
    reason: TreegridCommitReason,
    event: Event | undefined,
    extra: TreegridExpandedChangeExtra,
  ): boolean
  getSort(): DataTableSort
  /** Reports a new sort; returns whether it was applied. */
  commitSort(sort: DataTableSort, event: Event): boolean
}

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface TreegridKeyboardEvent {
  key: string
  code?: string | undefined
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
export interface TreegridRowInfo {
  /** The body row's place among the visible rows, `null` in the header and footer. */
  row: TreeRow | null
  selectable: boolean
  selected: boolean
  checked: TreeCheckedState
  disabled: boolean
  /** Focus is on the row or in one of its cells. */
  highlighted: boolean
  /** The row itself holds the tab stop. */
  tabStop: boolean
  loading: boolean
  loadError: boolean
  /** The 1-based `aria-rowindex` of a virtualized grid. */
  rowIndex: number | undefined
}

/** What a cell renders. */
export interface TreegridCellInfo {
  /** The cell is its own focus target, so it takes a `tabindex`. */
  focusable: boolean
  tabStop: boolean
  highlighted: boolean
}

/** What a row or select-all checkbox renders. */
export interface TreegridCheckboxInfo {
  checked: boolean
  indeterminate: boolean
  disabled: boolean
}

interface RowRegistration {
  element: HTMLElement
  getMeta(): TreegridRowMeta
}

/** A row of the grid's navigation: a mounted header or footer row, or a visible body row. */
interface GridRow {
  section: TreegridSection
  element: HTMLElement | null
  tree: TreeRow | null
  /** The position in its section: the index among the visible rows in the body. */
  position: number
}

/** The remembered tab stop: a body row by value, a header or footer row by position. */
interface Remembered {
  section: TreegridSection
  value: unknown
  position: number
  column: number | null
}

interface Snapshot {
  model: TreeModel
  rows: TreeRow[]
  rowIndex: Map<TreeNode, number>
  checked: Map<TreeNode, TreeCheckedState> | null
  selectedValues: unknown[]
  selected(value: unknown): boolean
  isExpanded(node: TreeNode): boolean
}

const SECTION_ORDER: Record<TreegridSection, number> = { header: 0, body: 1, footer: 2 }

const SELECTION_MOVES = new Set<TreegridKeyMove>([
  'up',
  'down',
  'pageUp',
  'pageDown',
  'first',
  'last',
])

const NO_STORE = { select: () => null }

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export class TreegridController {
  private registrations = new Map<HTMLElement, RowRegistration>()
  private columns = new Map<HTMLElement, () => TreegridColumnMeta>()
  private toggles = new Set<HTMLElement>()
  private cellTargets = new Map<HTMLElement, boolean>()
  private listeners = new Set<() => void>()
  private changeCount = 0
  private registryRevision = 0
  private modelRevision = 0
  private focusRevision = 0
  private notifyScheduled = false
  private ordered: RowRegistration[] = []
  private orderedRevision = -1
  private snapshot: Snapshot | null = null
  private snapshotKey: unknown[] = []
  private tabStopNode: { key: unknown[]; node: TreeNode | null } | null = null
  private elements: { key: unknown[]; map: Map<TreeNode, HTMLElement> } | null = null
  private remembered: Remembered | null = null
  private focusedRow: HTMLElement | null = null
  private focusedCell: HTMLElement | null = null
  private pending: { value: unknown; column: number | null; restore: boolean } | null = null
  private pendingTimeout = new Timeout()
  private status = new LiveStatus()
  private root: HTMLElement | null = null
  private lastSort: DataTableSort | undefined = undefined
  private cascadeAnchor: { value: unknown; baseValue: unknown[] } | null = null
  private typeahead: Typeahead
  private labelsList: Array<string | null> = []
  private typeaheadIndex = -1
  private loader: ChildLoader
  private tabEntry = new TabEntry((target, backward) => this.getEntryTarget(target, backward))
  private selection = new RowSelection<TreegridCommitReason>(() => {
    const params = this.getParams()
    return {
      multiple: params.multiple,
      disallowEmptySelection: params.disallowEmptySelection,
      comparer: params.isItemEqualToValue,
      getValue: params.getValue,
      commit: params.commit,
      announce: (event) => this.announceSelection(event),
    }
  })

  constructor(private readonly getParams: () => TreegridControllerParams) {
    this.loader = new ChildLoader(() => {
      const params = this.getParams()
      return {
        isItemEqualToValue: params.isItemEqualToValue,
        loadChildren: params.loadChildren,
        onLoadChildrenError: params.onLoadChildrenError,
        getName: (node) => this.getRowName(node),
        announce: (announcement) => this.announce(announcement as TreegridAnnouncement),
        onChange: () => this.notify(),
        onEmptied: () => {
          this.modelRevision += 1
          this.notify()
        },
        getRenderedCount: (value) => {
          const node = this.getSnapshot().model.find(value)
          return Array.isArray(node?.children) ? node.children.length : 0
        },
      }
    })
    this.typeahead = new Typeahead(
      () => ({
        store: NO_STORE,
        open: false,
        listRef: { current: this.labelsList },
        elementsRef: undefined,
        activeIndex: this.typeaheadIndex,
        selectedIndex: null,
        disabledIndices: undefined,
        onMatch: (index: number, event: any) => {
          const row = this.getGridRows().find(
            (entry) => entry.section === 'body' && entry.position === index,
          )
          if (row) {
            this.goTo(row, null, toNativeEvent(event))
          }
        },
        onTyping: undefined,
        resetMs: 750,
      }),
      -1,
    )
  }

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

  /** Raised each time the registry, a cell's measure, the focus or a load changes. */
  get changes() {
    return this.changeCount
  }

  /** The value, the expansion, the sort or a prop changed: the parts read their snapshots again. */
  notify() {
    this.changeCount += 1
    for (const listener of Array.from(this.listeners)) {
      listener()
    }
  }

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
    this.typeahead.dispose()
    this.loader.dispose()
    this.setRootElement(null)
  }

  // -------------------------------------------------------------------------------------------
  // Registry
  // -------------------------------------------------------------------------------------------

  /** Registers a mounted row; returns the cleanup for when it unmounts. */
  registerRow = (element: HTMLElement, getMeta: () => TreegridRowMeta) => {
    this.registrations.set(element, { element, getMeta })
    this.registryRevision += 1
    if (this.pending) {
      this.pendingTimeout.start(0, () => this.flushPending())
    }
    this.scheduleNotify()
    return () => {
      const doc = ownerDocument(element)
      const wasFocused = contains(element, activeElement(doc)) || this.focusedRow === element
      const meta = getMeta()
      this.registrations.delete(element)
      this.registryRevision += 1
      if (wasFocused) {
        const column = this.remembered?.column ?? null
        this.focusedRow = null
        this.focusedCell = null
        if (this.getParams().virtualized && meta.section === 'body' && this.isVisible(meta.value)) {
          this.pending ??= { value: meta.value, column, restore: true }
        } else {
          queueMicrotask(() => this.focusAfterRemoval())
        }
      }
      this.scheduleNotify()
    }
  }

  /** A mounted row's meta changed: read it again. */
  rowChanged() {
    this.registryRevision += 1
    this.scheduleNotify()
  }

  /** Rows may have moved in the DOM: the order is read again when next needed. */
  invalidateOrder() {
    this.orderedRevision = -1
  }

  /** Registers a ColumnHeader, for the column name the sort announcement reads. */
  registerColumn(element: HTMLElement, getMeta: () => TreegridColumnMeta) {
    this.columns.set(element, getMeta)
    return () => {
      this.columns.delete(element)
    }
  }

  /** Registers a RowToggle: a press on it toggles its row, and is not the row's press. */
  registerToggle(element: HTMLElement) {
    this.toggles.add(element)
    return () => {
      this.toggles.delete(element)
    }
  }

  /** Measures a cell after it rendered: whether it is its own focus target. */
  cellChanged(cell: HTMLElement) {
    const own = this.getCellTargetOf(cell) === cell
    if (this.cellTargets.get(cell) !== own) {
      this.cellTargets.set(cell, own)
      this.scheduleNotify()
    }
  }

  cellRemoved(cell: HTMLElement) {
    this.cellTargets.delete(cell)
  }

  private matches(a: unknown, b: unknown) {
    return (
      a !== undefined &&
      b !== undefined &&
      compareItemEquality(a, b, this.getParams().isItemEqualToValue)
    )
  }

  private getOrdered() {
    if (this.orderedRevision === this.registryRevision) {
      return this.ordered
    }
    const list = Array.from(this.registrations.values()).filter(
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

  private getSection(section: TreegridSection) {
    return this.getOrdered().filter((entry) => entry.getMeta().section === section)
  }

  private findRow(target: EventTarget | null): RowRegistration | undefined {
    for (let node = target as Node | null; node && node !== this.root; node = node.parentNode) {
      const entry = this.registrations.get(node as HTMLElement)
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
      const entry = parent ? this.registrations.get(parent) : undefined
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

  // -------------------------------------------------------------------------------------------
  // The model
  // -------------------------------------------------------------------------------------------

  private getSnapshot(): Snapshot {
    const params = this.getParams()
    const expanded = params.getExpanded()
    const value = params.getValue()
    const key = [
      this.modelRevision,
      params.items,
      params.getItemChildren,
      params.itemToStringLabel,
      params.isItemDisabled,
      params.isItemSelectable,
      params.isItemEqualToValue,
      expanded,
      value,
      params.selectable,
      params.multiple,
      params.cascade,
      params.disabled,
    ]
    if (this.snapshot && key.every((entry, index) => Object.is(entry, this.snapshotKey[index]))) {
      return this.snapshot
    }
    const comparer = params.isItemEqualToValue
    const { getItemChildren } = params
    const model = createTreeModelFromItems(params.items, {
      getItemChildren: (item) =>
        this.loader.emptied.has(item) ? undefined : getItemChildren?.(item),
      isItemDisabled: params.isItemDisabled,
      isItemSelectable: params.isItemSelectable,
      itemToStringLabel: params.itemToStringLabel,
      isItemEqualToValue: comparer,
    })
    const isOpen = createTreeValueMatcher(expanded, comparer)
    const isExpanded = (node: TreeNode) => isOpen(node.value)
    const rows = getTreeModelRows(model, isExpanded)
    const rowIndex = new Map<TreeNode, number>()
    rows.forEach((row, index) => rowIndex.set(row.node, index))
    const checked =
      params.cascade && params.multiple
        ? getTreeCheckedStates(model, normalizeTreeCascadeValue(model, toArray(value)))
        : null
    const selectedValues = getTreeSelectedValues(value, params.multiple)
    const remembered = this.remembered
    const previous = this.snapshot?.model
    if (remembered?.section === 'body' && previous && model.find(remembered.value) == null) {
      const node = previous.find(remembered.value)
      remembered.value = node ? getTreeRemovalTarget(node, previous, model)?.value : undefined
      remembered.column = null
    }
    this.snapshot = {
      model,
      rows,
      rowIndex,
      checked,
      selectedValues,
      selected: createTreeValueMatcher(selectedValues, comparer),
      isExpanded,
    }
    this.snapshotKey = key
    return this.snapshot
  }

  /** The body row that holds the tab stop: the remembered one, the first selected, the first. */
  private getTabStopNode(): TreeNode | null {
    const snapshot = this.getSnapshot()
    const params = this.getParams()
    const key = [snapshot, this.focusRevision, params.disabled]
    if (this.tabStopNode && key.every((entry, index) => entry === this.tabStopNode!.key[index])) {
      return this.tabStopNode.node
    }
    const { model, rows, checked } = snapshot
    const remembered = this.remembered
    const node = params.disabled
      ? null
      : getTreeTabStop({
          model,
          rows,
          focused: remembered?.section === 'body' ? remembered.value : undefined,
          selected: !params.selectable
            ? []
            : checked
              ? model.nodes.filter((entry) => checked.get(entry) === 'checked').map((n) => n.value)
              : snapshot.selectedValues,
        })
    this.tabStopNode = { key, node }
    return node
  }

  /** The visible rows, in order: what `Body` renders. */
  getRows(): readonly TreeRow[] {
    return this.getSnapshot().rows
  }

  /** Whether the grid has no rows. */
  isEmpty() {
    return this.getParams().items.length === 0
  }

  private nodeOf(value: unknown) {
    return value === undefined ? undefined : this.getSnapshot().model.find(value)
  }

  private isVisible(value: unknown) {
    const node = this.nodeOf(value)
    return node != null && this.getSnapshot().rowIndex.has(node)
  }

  /** The mounted body rows, by node. */
  private getBodyElements(snapshot: Snapshot) {
    const key = [this.registryRevision, snapshot]
    if (this.elements && key.every((entry, index) => entry === this.elements!.key[index])) {
      return this.elements.map
    }
    const map = new Map<TreeNode, HTMLElement>()
    for (const entry of this.registrations.values()) {
      const meta = entry.getMeta()
      if (meta.section !== 'body' || !entry.element.isConnected) {
        continue
      }
      const node = snapshot.model.find(meta.value)
      if (node) {
        map.set(node, entry.element)
      }
    }
    this.elements = { key, map }
    return map
  }

  /** Every row of the grid in order: header, the visible body rows, footer. */
  private getGridRows(): GridRow[] {
    const snapshot = this.getSnapshot()
    const elements = this.getBodyElements(snapshot)
    const result: GridRow[] = []
    const push = (section: TreegridSection) =>
      this.getSection(section).forEach((entry, position) =>
        result.push({ section, element: entry.element, tree: null, position }),
      )
    push('header')
    snapshot.rows.forEach((row, position) =>
      result.push({
        section: 'body',
        element: elements.get(row.node) ?? null,
        tree: row,
        position,
      }),
    )
    push('footer')
    return result
  }

  private isRowDisabled(meta: TreegridRowMeta) {
    if (this.getParams().disabled) {
      return true
    }
    return meta.section === 'body' && Boolean(this.nodeOf(meta.value)?.disabled)
  }

  private canSelect(node: TreeNode | undefined) {
    const params = this.getParams()
    return Boolean(
      params.selectable && !params.disabled && node && !node.disabled && node.selectable,
    )
  }

  private isCascade() {
    const params = this.getParams()
    return params.cascade && params.multiple
  }

  private checkedOf(node: TreeNode | undefined): TreeCheckedState {
    const checked = this.getSnapshot().checked
    return node && checked ? (checked.get(node) ?? 'unchecked') : 'unchecked'
  }

  private isNodeSelected(node: TreeNode) {
    return isTreegridRowSelected({
      cascade: this.isCascade(),
      selected: this.getSnapshot().selected(node.value),
      checked: this.checkedOf(node),
    })
  }

  // -------------------------------------------------------------------------------------------
  // Cells and the tab stop
  // -------------------------------------------------------------------------------------------

  private getControls(container: HTMLElement) {
    return getCellControls(
      container,
      (element) => isCellElement(element) || this.isInNested(element),
    )
  }

  private getCellTargetOf(cell: HTMLElement): HTMLElement {
    const entry = cell.parentElement ? this.registrations.get(cell.parentElement) : undefined
    const disabled = Boolean(entry && this.isRowDisabled(entry.getMeta()))
    return getCellTarget(cell, disabled ? [] : this.getControls(cell), disabled)
  }

  /** The row or cell that holds the tab stop. */
  private getTabStop(): {
    section: TreegridSection
    position: number
    column: number | null
  } | null {
    const params = this.getParams()
    if (params.disabled) {
      return null
    }
    const remembered = this.remembered
    if (remembered && remembered.section !== 'body') {
      if (this.getSection(remembered.section)[remembered.position]) {
        return {
          section: remembered.section,
          position: remembered.position,
          column: remembered.column ?? 0,
        }
      }
    }
    const snapshot = this.getSnapshot()
    const node = this.getTabStopNode()
    if (!node) {
      return this.getSection('header').length > 0
        ? { section: 'header', position: 0, column: 0 }
        : null
    }
    const keepColumn = remembered?.section === 'body' && this.matches(remembered.value, node.value)
    return {
      section: 'body',
      position: snapshot.rowIndex.get(node) ?? 0,
      column: keepColumn ? remembered!.column : null,
    }
  }

  private findGridRow(stop: { section: TreegridSection; position: number }) {
    return this.getGridRows().find(
      (row) => row.section === stop.section && row.position === stop.position,
    )
  }

  /** The element that takes focus for the tab stop: the row, or the cell's target. */
  getTabStopTarget(): HTMLElement | null {
    const stop = this.getTabStop()
    const row = stop ? this.findGridRow(stop) : undefined
    if (!stop || !row?.element) {
      return null
    }
    if (stop.column === null) {
      return row.element
    }
    const cells = getRowCells(row.element)
    const cell = cells[Math.min(stop.column, cells.length - 1)]
    return cell ? this.getCellTargetOf(cell) : null
  }

  /** What a row renders. `own` is the Row's section, item and `index`. */
  getRowInfo(
    element: HTMLElement | null,
    own: { section: TreegridSection; value: unknown; index?: number | undefined },
  ): TreegridRowInfo {
    const params = this.getParams()
    const highlighted = element != null && this.focusedRow === element
    if (own.section !== 'body') {
      return {
        row: null,
        selectable: false,
        selected: false,
        checked: 'unchecked',
        disabled: params.disabled,
        highlighted,
        tabStop: false,
        loading: false,
        loadError: false,
        rowIndex: this.getRowIndex(element, own.section, undefined),
      }
    }
    const snapshot = this.getSnapshot()
    const node = this.nodeOf(own.value)
    const index = node ? snapshot.rowIndex.get(node) : undefined
    const stop = this.getTabStop()
    return {
      row: index === undefined ? null : snapshot.rows[index],
      selectable: this.canSelect(node),
      selected: Boolean(params.selectable && node && this.isNodeSelected(node)),
      checked: this.checkedOf(node),
      disabled: params.disabled || Boolean(node?.disabled),
      highlighted,
      tabStop:
        stop != null && stop.section === 'body' && stop.column === null && stop.position === index,
      loading: this.loader.isLoading(own.value),
      loadError: this.loader.hasError(own.value),
      rowIndex: this.getRowIndex(element, 'body', own.index ?? index),
    }
  }

  private getRowIndex(
    element: HTMLElement | null,
    section: TreegridSection,
    index: number | undefined,
  ) {
    if (!this.getParams().virtualized) {
      return undefined
    }
    const headerCount = this.getSection('header').length
    if (section === 'body') {
      return index == null ? undefined : headerCount + index + 1
    }
    const position = element
      ? this.getSection(section).findIndex((entry) => entry.element === element)
      : -1
    if (position === -1) {
      return undefined
    }
    return section === 'header'
      ? position + 1
      : headerCount + this.getSnapshot().rows.length + position + 1
  }

  /** The `aria-rowcount` of a virtualized grid: header rows, the visible rows and footer rows. */
  getRowCount() {
    if (!this.getParams().virtualized) {
      return undefined
    }
    return (
      this.getSection('header').length +
      this.getSnapshot().rows.length +
      this.getSection('footer').length
    )
  }

  /** What a cell renders. */
  getCellInfo(cell: HTMLElement | null): TreegridCellInfo {
    const params = this.getParams()
    if (!cell || !cell.parentElement || !this.registrations.has(cell.parentElement)) {
      return { focusable: false, tabStop: false, highlighted: false }
    }
    const stop = this.getTabStop()
    let tabStop = false
    if (stop && stop.column !== null) {
      const row = this.findGridRow(stop)
      if (row?.element === cell.parentElement) {
        const cells = getRowCells(row.element)
        tabStop = cells[Math.min(stop.column, cells.length - 1)] === cell
      }
    }
    return {
      focusable: !params.disabled && this.cellTargets.get(cell) === true,
      tabStop,
      highlighted: this.focusedCell === cell,
    }
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  /** Registers the table element: its focus is tracked and Tab entries land on the tab stop. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    if (this.root) {
      this.root.removeEventListener('focusin', this.handleFocusIn)
      this.root.removeEventListener('focusout', this.handleFocusOut)
      this.tabEntry.setRoot(null)
    }
    this.root = element
    if (element) {
      element.addEventListener('focusin', this.handleFocusIn)
      element.addEventListener('focusout', this.handleFocusOut)
      this.tabEntry.setRoot(element)
    }
  }

  private getEntryTarget(target: Element, backward: boolean): HTMLElement | null {
    if (!this.findRow(target) || this.isInNested(target)) {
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
    if (this.tabEntry.isRedirected(target) || !target || this.isInNested(target)) {
      return
    }
    const entry = this.findRow(target)
    if (!entry) {
      this.setFocused(null, null)
      return
    }
    const meta = entry.getMeta()
    const found = this.findCell(target)
    if (!found && meta.section !== 'body') {
      return
    }
    this.pending = null
    this.remembered = {
      section: meta.section,
      value: meta.value,
      position: this.getSection(meta.section).findIndex((item) => item.element === entry.element),
      column: found ? getRowCells(entry.element).indexOf(found.cell) : null,
    }
    this.focusRevision += 1
    this.setFocused(entry.element, found?.cell ?? null)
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
          this.setFocused(null, null)
        }
      })
      return
    }
    this.setFocused(null, null)
  }

  private setFocused(row: HTMLElement | null, cell: HTMLElement | null) {
    if (this.focusedRow === row && this.focusedCell === cell) {
      this.notify()
      return
    }
    this.focusedRow = row
    this.focusedCell = cell
    this.notify()
  }

  private focusElement(element: HTMLElement) {
    element.focus({ preventScroll: true })
    element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  /** Focuses a row (`column` `null`) or the cell at `column`, or asks the app to mount the row. */
  private goTo(row: GridRow, column: number | null, event?: Event) {
    if (!row.element) {
      const params = this.getParams()
      if (params.virtualized && row.tree) {
        this.pending = { value: row.tree.value, column, restore: false }
        params.onRowHighlighted?.(row.tree.value, {
          reason: 'keyboard',
          index: row.position,
          event,
        })
      }
      return
    }
    this.pending = null
    if (column === null) {
      this.focusElement(row.element)
      return
    }
    const cells = getRowCells(row.element)
    const cell = cells[Math.min(column, cells.length - 1)]
    if (cell) {
      this.focusElement(this.getCellTargetOf(cell))
    }
  }

  private flushPending() {
    const pending = this.pending
    if (!pending) {
      return
    }
    const row = this.getGridRows().find(
      (entry) =>
        entry.section === 'body' && entry.tree && this.matches(entry.tree.value, pending.value),
    )
    if (!row?.element) {
      return
    }
    this.pending = null
    const doc = ownerDocument(row.element)
    const active = activeElement(doc)
    if (active && active !== doc.body && !(this.root && contains(this.root, active))) {
      return
    }
    let target: HTMLElement | null = row.element
    if (pending.column !== null) {
      const cells = getRowCells(row.element)
      const cell = cells[Math.min(pending.column, cells.length - 1)]
      target = cell ? this.getCellTargetOf(cell) : null
    }
    if (!target) {
      return
    }
    if (pending.restore) {
      target.focus({ preventScroll: true })
    } else {
      this.focusElement(target)
    }
  }

  /** Focus was on a removed row: it moves to the tab stop when nothing else took it. */
  private focusAfterRemoval() {
    if (!this.root) {
      return
    }
    const doc = ownerDocument(this.root)
    const active = activeElement(doc)
    if (active && active !== doc.body) {
      return
    }
    const target = this.getTabStopTarget()
    if (target) {
      this.focusElement(target)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Expansion
  // -------------------------------------------------------------------------------------------

  private getRowElement(node: TreeNode) {
    return this.getBodyElements(this.getSnapshot()).get(node) ?? null
  }

  /** Whether focus is in a row inside the node's subtree, below the node. */
  private isFocusWithin(node: TreeNode) {
    const entry = this.focusedRow ? this.registrations.get(this.focusedRow) : undefined
    const meta = entry?.getMeta()
    const focused = meta?.section === 'body' ? this.nodeOf(meta.value) : undefined
    return Boolean(focused && focused !== node && isTreeNodeWithin(focused, node))
  }

  /** Opens or closes a parent: an open that needs children loads them first. */
  setExpanded(
    value: unknown,
    open: boolean,
    reason: TreegridCommitReason,
    event: Event | undefined,
  ) {
    const params = this.getParams()
    const node = this.nodeOf(value)
    if (!node || node.children === undefined || params.disabled || node.disabled) {
      return
    }
    const expanded = params.getExpanded()
    const isOpen = createTreeValueMatcher(expanded, params.isItemEqualToValue)(node.value)
    if (!open) {
      if (this.loader.isLoading(node.value)) {
        this.loader.abort(node.value)
        return
      }
      if (!isOpen) {
        return
      }
      const focusInside = this.isFocusWithin(node)
      const applied = params.commitExpanded(
        expanded.filter((entry) => !this.matches(entry, node.value)),
        reason,
        event,
        { item: node.value, open: false },
      )
      if (applied) {
        this.announce({ type: 'collapsed', name: this.getRowName(node) })
        if (focusInside) {
          this.remembered = { section: 'body', value: node.value, position: 0, column: null }
          this.focusRevision += 1
          this.getRowElement(node)?.focus()
        }
      }
      return
    }
    if (isOpen) {
      return
    }
    if (this.loader.canLoad(node)) {
      if (this.loader.isLoading(node.value)) {
        return
      }
      void this.loader.load(node).then((count) => {
        if (count == null || count === 0) {
          return
        }
        const latest = this.getParams()
        const current = latest.getExpanded()
        if (createTreeValueMatcher(current, latest.isItemEqualToValue)(node.value)) {
          return
        }
        if (
          latest.commitExpanded([...current, node.value], reason, event, {
            item: node.value,
            open: true,
          })
        ) {
          this.loader.announceLoaded(node, count)
        }
      })
      return
    }
    if (
      params.commitExpanded([...expanded, node.value], reason, event, {
        item: node.value,
        open: true,
      })
    ) {
      this.announce({ type: 'expanded', name: this.getRowName(node) })
    }
  }

  /** Toggles a parent's expansion (a load in progress counts as open). */
  toggleExpanded(value: unknown, reason: TreegridCommitReason, event: Event | undefined) {
    const node = this.nodeOf(value)
    if (!node) {
      return
    }
    const open = this.getSnapshot().isExpanded(node) || this.loader.isLoading(value)
    this.setExpanded(value, !open, reason, event)
  }

  /** `*`: expands every closed enabled sibling of the row, loading those that need it. */
  private expandSiblings(node: TreeNode, event: Event) {
    const params = this.getParams()
    if (params.disabled) {
      return
    }
    const snapshot = this.getSnapshot()
    const siblings = getTreeSiblingsToExpand(snapshot.model, node, snapshot.isExpanded)
    if (siblings.length === 0) {
      return
    }
    const now = siblings.filter((sibling) => !this.loader.canLoad(sibling))
    const later = siblings.filter((sibling) => this.loader.canLoad(sibling))
    if (now.length > 0) {
      const applied = params.commitExpanded(
        [...params.getExpanded(), ...now.map((sibling) => sibling.value)],
        'keyboard',
        event,
        { items: now.map((sibling) => sibling.value) },
      )
      if (!applied) {
        return
      }
    }
    if (later.length === 0) {
      this.announce({ type: 'expandedSiblings', count: now.length })
      return
    }
    void Promise.all(later.map((sibling) => this.loader.load(sibling))).then((counts) => {
      const loaded = later.filter((_, index) => counts[index] != null && counts[index] !== 0)
      if (loaded.length > 0) {
        const latest = this.getParams()
        latest.commitExpanded(
          [...latest.getExpanded(), ...loaded.map((sibling) => sibling.value)],
          'keyboard',
          event,
          { items: loaded.map((sibling) => sibling.value) },
        )
      }
      this.announce({ type: 'expandedSiblings', count: now.length + loaded.length })
    })
  }

  // -------------------------------------------------------------------------------------------
  // Selection and actions
  // -------------------------------------------------------------------------------------------

  /** The name of a row: its `label`, else its RowHeader's text, else the item's label. */
  getRowName(node: TreeNode) {
    const element = this.getBodyElements(this.getSnapshot()).get(node)
    const meta = element ? this.registrations.get(element)?.getMeta() : undefined
    if (meta?.label) {
      return meta.label
    }
    const header = meta?.getRowHeader()?.textContent?.trim()
    return header || node.label
  }

  private announceSelection(event: RowSelectionEvent) {
    if (event.type === 'selected' || event.type === 'deselected') {
      const node = this.nodeOf(event.value)
      this.announce({ type: event.type, name: node ? this.getRowName(node) : '' })
      return
    }
    this.announce(event)
  }

  /** The visible rows selection works on. */
  private createBodyView(): RowSelectionView {
    const rows = this.getSnapshot().rows
    return {
      count: rows.length,
      value: (index) => rows[index].value,
      selectable: (index) => this.canSelect(rows[index].node),
      indexOf: (value) => rows.findIndex((row) => this.matches(row.value, value)),
    }
  }

  /** One row's toggle: its check under `cascade`, else its selection. */
  private toggleRow(
    node: TreeNode,
    reason: TreegridCommitReason,
    event: Event,
    options: { announce: boolean; force?: boolean | undefined },
  ) {
    const params = this.getParams()
    if (!this.isCascade()) {
      if (options.force === true && this.getSnapshot().selected(node.value)) {
        return
      }
      this.selection.toggle(node.value, reason, event, {
        silent: !options.announce,
        clearSingle: true,
      })
      return
    }
    const next = toggleTreeChecked({
      model: this.getSnapshot().model,
      value: toArray(params.getValue()),
      itemValue: node.value,
      cascadeValue: params.cascadeValue,
      force: options.force,
    })
    if (!next || (params.disallowEmptySelection && next.length === 0)) {
      return
    }
    const was = this.checkedOf(node) === 'checked'
    this.selectCascade(next, (next) => {
      this.cascadeAnchor = { value: node.value, baseValue: next }
      if (params.commit(next, reason, event) && options.announce) {
        this.announce({ type: was ? 'deselected' : 'selected', name: this.getRowName(node) })
      }
    })
  }

  /** Selects the rows from the anchor to the visible row at `target`. */
  private selectRange(target: number, reason: TreegridCommitReason, event: Event) {
    const params = this.getParams()
    const view = this.createBodyView()
    if (!this.isCascade()) {
      this.selection.selectRange(view, target, reason, event)
      return
    }
    const rows = this.getSnapshot().rows
    this.cascadeAnchor ??= { value: rows[target].value, baseValue: toArray(params.getValue()) }
    const anchor = this.cascadeAnchor
    const anchorIndex = view.indexOf(anchor.value)
    const from = Math.min(anchorIndex === -1 ? target : anchorIndex, target)
    const to = Math.max(anchorIndex === -1 ? target : anchorIndex, target)
    let value: readonly unknown[] = anchor.baseValue
    for (let index = from; index <= to; index += 1) {
      if (!view.selectable(index)) {
        continue
      }
      value =
        toggleTreeChecked({
          model: this.getSnapshot().model,
          value,
          itemValue: rows[index].value,
          cascadeValue: params.cascadeValue,
          force: true,
        }) ?? value
    }
    this.selectCascade(value.slice(), (value) => {
      if (params.commit(value, reason, event)) {
        this.announce({ type: 'selectedCount', count: this.countChecked(value) })
      }
    })
  }

  private ensureAnchor(value: unknown) {
    if (this.isCascade()) {
      this.cascadeAnchor ??= { value, baseValue: toArray(this.getParams().getValue()) }
    } else {
      this.selection.ensureAnchor(value)
    }
  }

  private hasAnchor() {
    return this.isCascade() ? this.cascadeAnchor != null : this.selection.hasAnchor
  }

  private countChecked(value: readonly unknown[]) {
    const model = this.getSnapshot().model
    const states = getTreeCheckedStates(model, normalizeTreeCascadeValue(model, value))
    return model.nodes.filter((node) => states.get(node) === 'checked').length
  }

  private selectCascade(value: unknown[], commit: (next: unknown[]) => void) {
    this.loader.select(
      value,
      this.getParams().cascadeValue === 'leaves',
      () => this.getSnapshot().model,
      commit,
    )
  }

  private selectAll(reason: TreegridCommitReason, event: Event) {
    const params = this.getParams()
    if (!params.selectable || !params.multiple || params.disabled) {
      return
    }
    if (!this.isCascade()) {
      this.selection.selectAll(this.createBodyView(), reason, event)
      return
    }
    const value = toArray(params.getValue())
    const next = toggleTreeCheckedAll({
      model: this.getSnapshot().model,
      value,
      cascadeValue: params.cascadeValue,
    })
    if (params.disallowEmptySelection && next.length === 0) {
      return
    }
    this.cascadeAnchor = null
    this.selectCascade(next, (next) => {
      if (!params.commit(next, reason, event)) {
        return
      }
      const count = this.countChecked(next)
      this.announce(count === 0 ? { type: 'clearedAll' } : { type: 'selectedAll', count })
    })
  }

  /** One row's selection gesture: a range with `extend` in multiple mode, else a toggle. */
  private selectRow(
    node: TreeNode,
    reason: TreegridCommitReason,
    event: Event,
    options: { extend: boolean; announce: boolean },
  ) {
    const params = this.getParams()
    if (options.extend && params.multiple && this.hasAnchor()) {
      const index = this.getSnapshot().rowIndex.get(node)
      if (index !== undefined) {
        this.selectRange(index, reason, event)
      }
      return
    }
    this.toggleRow(node, reason, event, { announce: options.announce })
  }

  private runAction(meta: TreegridRowMeta, reason: TreegridCommitReason, event: Event) {
    meta.onAction?.(createGenericEventDetails(reason, event) as TreegridActionDetails)
  }

  /** A click on a row: focus it, toggle it with `expandOnPress`, then select or run `onAction`. */
  onRowClick(element: HTMLElement, rawEvent: any) {
    this.invalidateOrder()
    const event = toNativeEvent(rawEvent) as MouseEvent
    const entry = this.registrations.get(element)
    const target = (getTarget(event) ?? rawEvent.target) as Element | null
    if (!entry || !target || !contains(element, target) || this.isInNested(target)) {
      return
    }
    for (const toggle of this.toggles) {
      if (contains(toggle, target)) {
        return
      }
    }
    const found = this.findCell(target)
    if (isInsideControl(target, found?.cell ?? element)) {
      return
    }
    const params = this.getParams()
    if (params.disabled || hasTextSelectionIn(this.root)) {
      return
    }
    const meta = entry.getMeta()
    const active = activeElement(ownerDocument(element))
    if (meta.section !== 'body') {
      if (found && !contains(found.cell, active)) {
        this.getCellTargetOf(found.cell).focus({ preventScroll: true })
      }
      return
    }
    if (active !== element && !(found && contains(found.cell, active))) {
      element.focus({ preventScroll: true })
    }
    const node = this.nodeOf(meta.value)
    if (!node || this.isRowDisabled(meta)) {
      return
    }
    if (params.expandOnPress && node.children !== undefined) {
      this.toggleExpanded(node.value, 'pointer', event)
    }
    if (params.selectOnPress && this.canSelect(node)) {
      this.selectRow(node, 'pointer', event, { extend: event.shiftKey, announce: true })
      return
    }
    this.runAction(meta, 'pointer', event)
  }

  /** A press on a RowToggle: toggles its row. */
  onToggleClick(rowElement: HTMLElement | null, rawEvent: any) {
    const entry = rowElement ? this.registrations.get(rowElement) : undefined
    if (!entry || this.getParams().disabled) {
      return
    }
    const meta = entry.getMeta()
    const active = activeElement(ownerDocument(entry.element))
    if (!contains(entry.element, active)) {
      entry.element.focus({ preventScroll: true })
    }
    this.toggleExpanded(meta.value, 'pointer', toNativeEvent(rawEvent))
  }

  /** A press or Space on a row's checkbox: toggles the row, Shift selects the range. */
  onRowCheckboxPress(rowElement: HTMLElement | null, rawEvent: any, reason: TreegridCommitReason) {
    const event = toNativeEvent(rawEvent)
    const entry = rowElement ? this.registrations.get(rowElement) : undefined
    const node = entry ? this.nodeOf(entry.getMeta().value) : undefined
    if (!node || !this.canSelect(node)) {
      return
    }
    const extend = Boolean((event as MouseEvent | KeyboardEvent).shiftKey)
    this.selectRow(node, reason, event, { extend, announce: false })
  }

  /** A press or Space on the select-all checkbox. */
  onSelectAllPress(rawEvent: any, reason: TreegridCommitReason) {
    this.selectAll(reason, toNativeEvent(rawEvent))
  }

  /** What a row's checkbox renders: `mixed` for a partly checked parent under `cascade`. */
  getRowCheckboxInfo(value: unknown, checkboxDisabled: boolean): TreegridCheckboxInfo {
    const params = this.getParams()
    const node = this.nodeOf(value)
    const cascade = this.isCascade()
    const checked = this.checkedOf(node)
    return {
      checked: Boolean(
        params.selectable &&
        node &&
        (cascade ? checked === 'checked' : this.getSnapshot().selected(node.value)),
      ),
      indeterminate: Boolean(params.selectable && cascade && checked === 'mixed'),
      disabled: checkboxDisabled || !this.canSelect(node),
    }
  }

  /** What the select-all checkbox renders: checked, mixed, or disabled when no row can be selected. */
  getSelectAllInfo(checkboxDisabled: boolean): TreegridCheckboxInfo {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const disabled = checkboxDisabled || !params.multiple || !params.selectable || params.disabled
    if (this.isCascade()) {
      const roots = snapshot.model.roots.filter((root) => !root.disabled)
      const states = roots.map((root) => this.checkedOf(root))
      const all = states.length > 0 && states.every((state) => state === 'checked')
      return {
        checked: all,
        indeterminate: !all && states.some((state) => state !== 'unchecked'),
        disabled: disabled || roots.length === 0,
      }
    }
    const view = this.createBodyView()
    const itemValues: unknown[] = []
    const unselectable: boolean[] = []
    for (let index = 0; index < view.count; index += 1) {
      itemValues.push(view.value(index))
      unselectable.push(!view.selectable(index))
    }
    const state = getDataTableSelectAllState({
      value: toArray(params.getValue()),
      itemValues,
      disabled: unselectable,
      comparer: params.isItemEqualToValue,
    })
    return {
      checked: state === true,
      indeterminate: state === 'mixed',
      disabled: disabled || unselectable.every(Boolean),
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
      allowUnsorted: true,
    })
    params.commitSort(next, toNativeEvent(rawEvent))
  }

  /** Call after every commit with the current sort: a change after the first call is announced. */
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

  private getColumnName(column: string) {
    for (const [element, getMeta] of this.columns) {
      const meta = getMeta()
      if (meta.column !== column) {
        continue
      }
      return meta.label || meta.getTriggerText()?.trim() || element.textContent?.trim() || column
    }
    return column
  }

  // -------------------------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------------------------

  /** The grid's keyboard, for a key on a row, a cell or a control inside one. */
  onKeyDown = (event: TreegridKeyboardEvent) => {
    this.invalidateOrder()
    const root = this.root
    const target = event.target as Element | null
    if (event.defaultPrevented || !root || !target || !contains(root, target)) {
      return
    }
    if (this.isInNested(target)) {
      return
    }
    const entry = this.findRow(target)
    if (!entry) {
      return
    }
    const params = this.getParams()
    const rowDisabled = this.isRowDisabled(entry.getMeta())
    const found = this.findCell(target)
    if (!found) {
      if (target !== entry.element) {
        return
      }
      if (event.key === 'Tab') {
        this.handleTab(event, entry, target, null, rowDisabled)
      } else if (!params.disabled) {
        this.handleRowKey(event, entry)
      }
      return
    }
    const { cell } = found
    const cellTarget = this.getCellTargetOf(cell)
    if (event.key === 'Tab') {
      this.handleTab(event, entry, target, cell, rowDisabled)
      return
    }
    if (params.disabled) {
      return
    }
    if (target !== cellTarget) {
      if (cellTarget === cell && !rowDisabled) {
        handleCellControlKey(event, {
          cell,
          target,
          controls: this.getControls(cell),
          direction: params.direction,
          focusCell: () => this.focusElement(cell),
          moveVertical: (down) =>
            this.applyMove(down ? 'down' : 'up', entry, cell, toNativeEvent(event)),
        })
      }
      return
    }
    this.handleCellKey(event, entry, cell, cellTarget === cell)
  }

  /**
   * Tab inside the grid (Open UI `itemcontrols`): from a row, its first control; from a cell, the
   * row's next control after it; Shift+Tab back through the row's controls to the row; out after
   * the last and before the row. A disabled row sends every Tab out.
   */
  private handleTab(
    event: TreegridKeyboardEvent,
    entry: RowRegistration,
    target: Element,
    cell: HTMLElement | null,
    rowDisabled: boolean,
  ) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    const row = entry.element
    const backward = event.shiftKey
    const back = entry.getMeta().section === 'body' ? row : null
    let next: HTMLElement | null = null
    if (!rowDisabled) {
      const controls = this.getControls(row)
      const index = controls.findIndex((control) => contains(control, target))
      if (target === row) {
        next = backward ? null : (controls[0] ?? null)
      } else if (index !== -1) {
        next = backward ? (controls[index - 1] ?? back) : (controls[index + 1] ?? null)
      } else if (cell) {
        const position = (control: HTMLElement) => cell.compareDocumentPosition(control)
        next = backward
          ? (controls
              .filter((control) => position(control) & Node.DOCUMENT_POSITION_PRECEDING)
              .at(-1) ?? back)
          : (controls.find((control) => position(control) & Node.DOCUMENT_POSITION_FOLLOWING) ??
            null)
      }
    }
    const element = next ?? getTabbableOutside(this.root!, backward ? -1 : 1)
    if (element) {
      event.preventDefault()
      element.focus()
    }
  }

  private handleRowKey(event: TreegridKeyboardEvent, entry: RowRegistration) {
    const params = this.getParams()
    const meta = entry.getMeta()
    const node = this.nodeOf(meta.value)
    if (!node) {
      return
    }
    const native = toNativeEvent(event)
    const { key } = event
    const mod = event.ctrlKey || event.metaKey
    const noModifier = !mod && !event.shiftKey && !event.altKey
    if (mod && !event.shiftKey && !event.altKey && key.toLowerCase() === 'a') {
      if (params.multiple && params.selectable) {
        event.preventDefault()
        this.selectAll('keyboard', native)
      }
      return
    }
    if (key === ' ' && this.typeahead.isTyping && !mod && !event.altKey) {
      this.runTypeahead(event, node)
      return
    }
    if (key === ' ') {
      if (!mod && !event.altKey) {
        this.handleSpace(event, node, native)
      }
      return
    }
    if (key === 'Enter') {
      if (!noModifier || this.isRowDisabled(meta)) {
        return
      }
      if (meta.onAction) {
        event.preventDefault()
        this.runAction(meta, 'keyboard', native)
      } else if (node.children !== undefined) {
        event.preventDefault()
        this.toggleExpanded(node.value, 'keyboard', native)
      }
      return
    }
    if (this.handleMove(event, entry, null, native)) {
      return
    }
    if (key.length === 1 && !mod && !event.altKey) {
      this.runTypeahead(event, node)
    }
  }

  private handleCellKey(
    event: TreegridKeyboardEvent,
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
        this.selectAll('keyboard', native)
      }
      return
    }
    const node = meta.section === 'body' ? this.nodeOf(meta.value) : undefined
    if (key === ' ') {
      if (ownCell && !mod && !event.altKey && node) {
        this.handleSpace(event, node, native)
      }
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
      } else if (node && meta.onAction) {
        event.preventDefault()
        this.runAction(meta, 'keyboard', native)
      }
      return
    }
    this.handleMove(event, entry, cell, native)
  }

  /** Space: toggles the row, Shift+Space selects the range in multiple mode. */
  private handleSpace(event: TreegridKeyboardEvent, node: TreeNode, native: Event) {
    const params = this.getParams()
    if (!this.canSelect(node)) {
      return
    }
    event.preventDefault()
    if (event.shiftKey) {
      if (params.multiple) {
        this.ensureAnchor(node.value)
        this.selectRange(this.getSnapshot().rowIndex.get(node) ?? 0, 'keyboard', native)
      } else if (!this.isNodeSelected(node)) {
        this.toggleRow(node, 'keyboard', native, { announce: true })
      }
      return
    }
    this.toggleRow(node, 'keyboard', native, { announce: true })
  }

  /** A navigation key: moves, expands or collapses, or with Shift extends the selection. */
  private handleMove(
    event: TreegridKeyboardEvent,
    entry: RowRegistration,
    cell: HTMLElement | null,
    native: Event,
  ) {
    const params = this.getParams()
    const move = getTreegridKeyMove({
      key: event.key,
      code: event.code,
      modifiers: event,
      direction: params.direction,
    })
    if (move == null) {
      return false
    }
    if (event.shiftKey && move !== 'expandSiblings') {
      const meta = entry.getMeta()
      if (
        SELECTION_MOVES.has(move) &&
        params.multiple &&
        params.selectable &&
        meta.section === 'body'
      ) {
        event.preventDefault()
        this.extendSelection(meta, cell, move, native)
      }
      return true
    }
    event.preventDefault()
    this.applyMove(move, entry, cell, native)
    return true
  }

  private applyMove(
    move: TreegridKeyMove,
    entry: RowRegistration,
    cell: HTMLElement | null,
    event: Event,
  ) {
    const rows = this.getGridRows()
    const meta = entry.getMeta()
    const index =
      meta.section === 'body'
        ? rows.findIndex((row) => row.tree != null && this.matches(row.tree.value, meta.value))
        : rows.findIndex((row) => row.element === entry.element)
    if (index === -1) {
      return
    }
    const cells = getRowCells(entry.element)
    const focus: TreegridFocus = { row: index, column: cell ? cells.indexOf(cell) : null }
    const action = getTreegridKeyTarget({
      move,
      focus,
      rows: rows.map((row) => row.tree),
      columnCount: this.getParams().getColumnCount?.() ?? cells.length,
    })
    if (!action) {
      return
    }
    switch (action.type) {
      case 'focus':
        this.goTo(rows[action.row], action.column, event)
        return
      case 'expand':
        this.setExpanded(action.row.value, true, 'keyboard', event)
        return
      case 'collapse':
        this.setExpanded(action.row.value, false, 'keyboard', event)
        return
      default:
        this.expandSiblings(action.row.node, event)
    }
  }

  /** Shift with Up, Down, the Page keys or Ctrl+Home/End: move over the body and extend the range. */
  private extendSelection(
    meta: TreegridRowMeta,
    cell: HTMLElement | null,
    move: TreegridKeyMove,
    event: Event,
  ) {
    const snapshot = this.getSnapshot()
    const node = this.nodeOf(meta.value)
    const from = node ? (snapshot.rowIndex.get(node) ?? -1) : -1
    const count = snapshot.rows.length
    if (from === -1 || count === 0) {
      return
    }
    const last = count - 1
    const to =
      move === 'down'
        ? Math.min(from + 1, last)
        : move === 'up'
          ? Math.max(from - 1, 0)
          : move === 'pageDown'
            ? Math.min(from + 10, last)
            : move === 'pageUp'
              ? Math.max(from - 10, 0)
              : move === 'first'
                ? 0
                : last
    if (to === from && (move === 'up' || move === 'down')) {
      return
    }
    this.ensureAnchor(meta.value)
    this.selectRange(to, 'keyboard', event)
    const row = this.getGridRows().find(
      (entry) => entry.section === 'body' && entry.position === to,
    )
    if (row) {
      const column = cell?.parentElement ? getRowCells(cell.parentElement).indexOf(cell) : -1
      this.goTo(row, column === -1 ? null : column, event)
    }
  }

  private runTypeahead(event: TreegridKeyboardEvent, node: TreeNode) {
    const snapshot = this.getSnapshot()
    this.labelsList = snapshot.rows.map((row) => this.getRowName(row.node))
    this.typeaheadIndex = snapshot.rowIndex.get(node) ?? -1
    this.typeahead.onKeyDown(event)
  }

  // -------------------------------------------------------------------------------------------
  // Status and development checks
  // -------------------------------------------------------------------------------------------

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  private announce(announcement: TreegridAnnouncement) {
    const params = this.getParams()
    this.status.announce(getTreegridAnnouncement(announcement, params.labels, params.locale))
  }

  /**
   * The development warnings that look at the whole grid after a commit: rows with different
   * numbers of cells, spanned cells, and body rows that are not the visible rows in order.
   */
  checkTable() {
    if (process.env.NODE_ENV === 'production' || !this.root) {
      return
    }
    const ordered = this.getOrdered()
    const counts = new Set(ordered.map((entry) => getRowCells(entry.element).length))
    if (counts.size > 1 && this.getParams().getColumnCount?.() == null) {
      warn(
        'A <Treegrid.Root> has rows with different numbers of cells. Treegrid navigation moves ' +
          'by row and column, so every row must have the same cells; render an empty cell where ' +
          'a row has no value.',
      )
    }
    const spanned = ordered.some((entry) =>
      getRowCells(entry.element).some(
        (cell) =>
          Number(cell.getAttribute('colspan') ?? 1) > 1 ||
          Number(cell.getAttribute('rowspan') ?? 1) > 1,
      ),
    )
    if (spanned) {
      warn(
        'A <Treegrid.Root> has a cell with `colSpan` or `rowSpan` above 1. A treegrid is ' +
          'navigated by row and column and must be rectangular; spans are supported only inside ' +
          '<Treegrid.Empty>.',
      )
    }
    const snapshot = this.getSnapshot()
    const body = ordered.filter((entry) => entry.getMeta().section === 'body')
    const outside = body.some((entry) => !this.isVisible(entry.getMeta().value))
    if (outside) {
      warn(
        'A <Treegrid.Row> in <Treegrid.Body> is not one of the visible rows. The rows come from ' +
          '`items`, `getItemChildren` and `expanded`; render the rows `Treegrid.Body` gives its ' +
          'children function, each with its `row`.',
      )
    }
    if (!this.getParams().virtualized) {
      return
    }
    const indexes = body.map((entry) => {
      const node = this.nodeOf(entry.getMeta().value)
      return node ? (snapshot.rowIndex.get(node) ?? -1) : -1
    })
    if (indexes.some((index, position) => position > 0 && indexes[position - 1] >= index)) {
      warn(
        'The body rows of a virtualized <Treegrid.Root> are not in the order of the visible ' +
          'rows. Screen readers read rows in document order; render the rows in the DOM in their ' +
          'visual order.',
      )
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Event details
// ---------------------------------------------------------------------------------------------

/** The event details of a value change: `pointer` for a press, `keyboard` for a key. */
export function createTreegridChangeDetails(reason: TreegridCommitReason, event: Event) {
  return createChangeEventDetails(reason === 'pointer' ? REASONS.pointer : REASONS.keyboard, event)
}

/** The event details of an expansion change: `item` and `open`, or `items`. */
export function createTreegridExpandedChangeDetails(
  reason: TreegridCommitReason,
  event: Event | undefined,
  extra: TreegridExpandedChangeExtra,
) {
  return createChangeEventDetails(
    reason === 'pointer' ? REASONS.pointer : REASONS.keyboard,
    event,
    undefined,
    extra,
  )
}

/** The event details of a sort change: `trigger-press`. */
export function createTreegridSortChangeDetails(event: Event) {
  return createChangeEventDetails(REASONS.triggerPress, event)
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

const NAME_WARNING =
  'A Treegrid has no accessible name. Add a <Treegrid.Caption>, or `aria-label` or ' +
  '`aria-labelledby` to <Treegrid.Root>, so screen readers can announce it.'

/** The development warning for a treegrid without an accessible name, a tick after mount. */
export class TreegridNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the grid (aria-label, aria-labelledby, the Caption). */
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
export function checkTreegridProps(options: { cascade: boolean; multiple: boolean }) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.cascade && !options.multiple) {
    warn(
      '<Treegrid.Root cascade> has no effect without `multiple`. A cascade checks a parent ' +
        'with its children, which needs a multiple selection; set `multiple`.',
    )
  }
}

/** The development warnings of a mounted body row. */
export function checkTreegridRow(options: {
  section: TreegridSection
  hasRow: boolean
  hasRowHeader: boolean
  virtualized: boolean
  index: number | undefined
}) {
  if (process.env.NODE_ENV === 'production' || options.section !== 'body') {
    return
  }
  if (!options.hasRow) {
    warn(
      'A <Treegrid.Row> in <Treegrid.Body> has no `row`. A body row is one of the visible rows: ' +
        "render it from Body's children function and pass the row it gives as `row`.",
    )
  }
  if (!options.hasRowHeader) {
    warn(
      'A <Treegrid.Row> has no <Treegrid.RowHeader>. The row header names the row and holds its ' +
        'toggle and indentation; render the cell that names the row as <Treegrid.RowHeader>.',
    )
  }
  if (options.virtualized && options.index == null) {
    warn(
      'A <Treegrid.Row> in a virtualized treegrid has no `index`. The grid writes ' +
        "`aria-rowindex` from it; pass the row's index among the visible rows as `index`.",
    )
  }
}

/** The development warning for a SortTrigger whose ColumnHeader has no `column`. */
export function checkTreegridSortTrigger(column: string | undefined) {
  if (process.env.NODE_ENV === 'production' || column !== undefined) {
    return
  }
  warn(
    'A <Treegrid.ColumnHeader> holding a <Treegrid.SortTrigger> has no `column`. The sort ' +
      'names the column it sorts; pass `column` to the ColumnHeader.',
  )
}

/** The development warning for a SelectAllCheckbox without `multiple`. */
export function checkTreegridSelectAll(multiple: boolean) {
  if (process.env.NODE_ENV === 'production' || multiple) {
    return
  }
  warn(
    '<Treegrid.SelectAllCheckbox> needs <Treegrid.Root multiple>. A single selection has ' +
      'nothing to select all of; remove the checkbox or set `multiple`.',
  )
}

/** The development warning for a cell without `columnIndex` in a grid with `columnCount`. */
export function checkTreegridCell(
  columnCount: number | undefined,
  columnIndex: number | undefined,
) {
  if (process.env.NODE_ENV === 'production' || columnCount == null || columnIndex != null) {
    return
  }
  warn(
    'A cell of a <Treegrid.Root columnCount> has no `columnIndex`. `aria-colindex` comes from ' +
      "each cell's `columnIndex`; pass the 0-based column index to every cell.",
  )
}
