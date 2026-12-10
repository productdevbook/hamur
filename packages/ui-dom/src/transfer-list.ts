import {
  DEFAULT_TRANSFER_LIST_LABELS,
  REASONS,
  TRANSFER_LIST_ACTIONS,
  TRANSFER_LIST_FILTER_STATUS_DELAY,
  compareItemEquality,
  createChangeEventDetails,
  createCollatorItemFilter,
  getListPosition,
  getTransferListActionLabel,
  getTransferListActionSides,
  getTransferListAnnouncement,
  getTransferListFocusAfterMove,
  getTransferListMove,
  getTransferListSelectionAfterMove,
  getTransferListSelectionOnSide,
  getTransferListShown,
  getTransferListSides,
  getTreeDropPosition,
  isTransferListActionApplicable,
  mergeTagListLabels,
  serializeValue,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  ItemEqualityComparer,
  TextDirection,
  TransferListActionName,
  TransferListChangeEventDetails,
  TransferListChangeEventReason,
  TransferListDropPosition,
  TransferListFocusTarget,
  TransferListLabels,
  TransferListMoveCause,
  TransferListSide,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { autoScrollOnDrag } from './drag-auto-scroll'
import { isEditableTarget } from './editable-target'
import { getFilter } from './filter'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'

export type TransferListSelectionChangeDetails = ChangeEventDetails<typeof REASONS.none>

export type TransferListQueryChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.none

export interface TransferListControllerParams {
  items: readonly unknown[]
  value: readonly unknown[]
  defaultValue: readonly unknown[]
  comparer: ItemEqualityComparer
  isItemDisabled: ((item: any) => boolean) | undefined
  itemToStringLabel: (item: any) => string
  filter: ((item: any, query: string) => boolean) | undefined
  reorderable: boolean
  allowDrag: boolean
  moveOnDoubleClick: boolean
  disabled: boolean
  readOnly: boolean
  labels: Partial<TransferListLabels> | undefined
  direction: TextDirection
  form: string | undefined
  controlled: boolean
  hasValueChangeHandler: boolean
  setValue(value: unknown[], details: TransferListChangeEventDetails): void
  getSelection(side: TransferListSide): readonly unknown[]
  setSelection(
    side: TransferListSide,
    selection: unknown[],
    details: TransferListSelectionChangeDetails,
  ): void
  getDefaultSelection(side: TransferListSide): readonly unknown[]
  getQuery(side: TransferListSide): string
  setQuery(
    side: TransferListSide,
    query: string,
    details: ChangeEventDetails<TransferListQueryChangeReason>,
  ): void
  getDefaultQuery(side: TransferListSide): string
}

export interface TransferListListOptions {
  orientation: 'vertical' | 'horizontal'
  virtualized: boolean
  selectionControlled: boolean
  hasSelectionChangeHandler: boolean
  onItemHighlighted:
    | ((
        item: any,
        details: { reason: 'keyboard'; index: number; event: Event | undefined },
      ) => void)
    | undefined
}

export interface TransferListDropTarget {
  side: TransferListSide
  item: unknown
  position: TransferListDropPosition | null
}

export interface TransferListSnapshot {
  version: number
  shown: Record<TransferListSide, unknown[]>
  total: Record<TransferListSide, number>
  empty: Record<TransferListSide, boolean>
  filtered: Record<TransferListSide, boolean>
  applicable: Record<TransferListActionName, boolean>
  dragging: boolean
  draggingItems: unknown[]
  dropTarget: TransferListDropTarget | null
}

interface ListEntry {
  element: HTMLElement
  getOptions(): TransferListListOptions
  removeListener(): void
}

interface DragSession {
  side: TransferListSide
  item: unknown
  items: unknown[]
  element: HTMLElement
  dropped: boolean
}

interface PendingMove {
  before: readonly unknown[]
  event: Event | undefined
  focus: { side: TransferListSide; target: TransferListFocusTarget } | null
  announcement: string
}

interface PendingFocus {
  side: TransferListSide
  item: unknown
}

const SIDES: readonly TransferListSide[] = ['source', 'target']

function sameArray(a: readonly unknown[], b: readonly unknown[], comparer: ItemEqualityComparer) {
  return (
    a.length === b.length && a.every((item, index) => compareItemEquality(item, b[index], comparer))
  )
}

function hasAccessibleName(element: Element) {
  return Boolean(
    element.getAttribute('aria-label')?.trim() || element.getAttribute('aria-labelledby')?.trim(),
  )
}

const defaultFilters = new WeakMap<(item: any) => string, (item: any, query: string) => boolean>()

function getDefaultFilter(itemToStringLabel: (item: any) => string) {
  let filter = defaultFilters.get(itemToStringLabel)
  if (!filter) {
    filter = createCollatorItemFilter(getFilter(), itemToStringLabel)
    defaultFilters.set(itemToStringLabel, filter)
  }
  return filter
}

export class TransferListController {
  private readonly listeners = new Set<() => void>()
  private readonly status = new LiveStatus()
  private readonly lists: Partial<Record<TransferListSide, ListEntry>> = {}
  private readonly labelElements: Partial<Record<TransferListSide, HTMLElement>> = {}
  private readonly filterElements: Partial<Record<TransferListSide, HTMLElement>> = {}
  private readonly itemElements: Record<TransferListSide, Map<HTMLElement, { item: unknown }>> = {
    source: new Map(),
    target: new Map(),
  }
  private readonly sideCounts: Record<TransferListSide, number> = { source: 0, target: 0 }
  private readonly warned = new Set<string>()
  private readonly resetTimeout = new Timeout()
  private readonly warningTimeout = new Timeout()
  private readonly filterStatusTimeout = new Timeout()
  private readonly pendingTimeout = new Timeout()
  private readonly focusTimeout = new Timeout()
  private readonly lastPruned: Record<TransferListSide, readonly unknown[] | null> = {
    source: null,
    target: null,
  }
  private readonly listFocused: Record<TransferListSide, boolean> = { source: false, target: false }
  private actionCount = 0
  private root: HTMLElement | null = null
  private mounted = false
  private formElement: HTMLFormElement | null = null
  private formId: string | undefined
  private pending: PendingMove | null = null
  private pendingFocus: PendingFocus | null = null
  private clickRecord: { side: TransferListSide; item: unknown; selection: unknown[] } | null = null
  private drag: DragSession | null = null
  private dropTarget: TransferListDropTarget | null = null
  private dragVersion = 0
  private snapshot: TransferListSnapshot | null = null
  private snapshotKeys: unknown[] = []
  private notifiedVersion = 0
  private version = 0
  private checkedItems: readonly unknown[] | null = null
  private checkedValue: readonly unknown[] | null = null

  constructor(private readonly getParams: () => TransferListControllerParams) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): TransferListSnapshot => {
    const params = this.getParams()
    const keys = [
      params.items,
      params.value,
      params.comparer,
      params.isItemDisabled,
      params.filter,
      params.itemToStringLabel,
      params.reorderable,
      params.disabled,
      params.readOnly,
      params.getQuery('source'),
      params.getQuery('target'),
      params.getSelection('source'),
      params.getSelection('target'),
      this.dragVersion,
    ]
    if (
      this.snapshot &&
      keys.length === this.snapshotKeys.length &&
      keys.every((key, index) => Object.is(key, this.snapshotKeys[index]))
    ) {
      return this.snapshot
    }
    this.snapshotKeys = keys
    this.version += 1
    this.snapshot = this.computeSnapshot(params)
    return this.snapshot
  }

  private computeSnapshot(params: TransferListControllerParams): TransferListSnapshot {
    const filter = params.filter ?? getDefaultFilter(params.itemToStringLabel)
    const sides = getTransferListSides({
      items: params.items,
      value: params.value,
      comparer: params.comparer,
    })
    const queries = { source: params.getQuery('source'), target: params.getQuery('target') }
    const shown = {
      source: getTransferListShown({ items: sides.source, query: queries.source, filter }),
      target: getTransferListShown({ items: sides.target, query: queries.target, filter }),
    }
    const applicable = {} as Record<TransferListActionName, boolean>
    for (const action of TRANSFER_LIST_ACTIONS) {
      applicable[action] = isTransferListActionApplicable({
        action,
        value: params.value,
        sourceSelection: params.getSelection('source'),
        targetSelection: params.getSelection('target'),
        sourceShown: shown.source,
        targetShown: shown.target,
        isItemDisabled: params.isItemDisabled,
        comparer: params.comparer,
        reorderable: params.reorderable,
        disabled: params.disabled,
        readOnly: params.readOnly,
      })
    }
    return {
      version: this.version,
      shown,
      total: { source: sides.source.length, target: sides.target.length },
      empty: { source: shown.source.length === 0, target: shown.target.length === 0 },
      filtered: { source: queries.source !== '', target: queries.target !== '' },
      applicable,
      dragging: this.drag !== null,
      draggingItems: this.drag?.items ?? [],
      dropTarget: this.dropTarget,
    }
  }

  private matches(a: unknown, b: unknown) {
    return compareItemEquality(a, b, this.getParams().comparer)
  }

  private getLabels() {
    return mergeTagListLabels(DEFAULT_TRANSFER_LIST_LABELS, this.getParams().labels)
  }

  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    this.attachForm()
    const params = this.getParams()
    if (params.controlled && !params.hasValueChangeHandler && !params.readOnly) {
      this.warnOnce('controlled', CONTROLLED_WARNING)
    }
    this.checkData()
    this.warningTimeout.start(0, () => {
      if (!this.mounted) {
        return
      }
      if (this.root && !hasAccessibleName(this.root)) {
        this.warnOnce('name', GROUP_NAME_WARNING)
      }
      if (this.actionCount === 0) {
        this.warnOnce('actions', NO_ACTION_WARNING)
      }
      SIDES.forEach((side) => {
        const filter = this.filterElements[side]
        if (filter && !isNamedInput(filter)) {
          this.warnOnce(`filter:${side}`, FILTER_NAME_WARNING)
        }
      })
    })
  }

  dispose() {
    this.mounted = false
    this.detachForm()
    this.resetTimeout.clear()
    this.warningTimeout.clear()
    this.filterStatusTimeout.clear()
    this.pendingTimeout.clear()
    this.focusTimeout.clear()
    this.pending = null
    this.pendingFocus = null
    this.clickRecord = null
    if (this.drag || this.dropTarget) {
      this.drag = null
      this.dropTarget = null
      this.dragVersion += 1
    }
    SIDES.forEach((side) => {
      this.lists[side]?.removeListener()
    })
    this.status.clear()
  }

  sync() {
    const params = this.getParams()
    if (this.mounted && params.form !== this.formId) {
      this.attachForm()
    }
    const snapshot = this.getSnapshot()
    const pending = this.pending
    this.pending = null
    this.pendingTimeout.clear()
    const accepted = pending !== null && pending.before !== params.value

    SIDES.forEach((side) => {
      const selection = params.getSelection(side)
      const pruned = getTransferListSelectionOnSide({
        selection,
        shown: snapshot.shown[side],
        comparer: params.comparer,
      })
      if (pruned === selection) {
        this.lastPruned[side] = null
        return
      }
      if (this.lastPruned[side] === selection) {
        return
      }
      this.lastPruned[side] = selection
      params.setSelection(
        side,
        pruned.slice(),
        createChangeEventDetails(REASONS.none, accepted ? pending.event : undefined),
      )
    })

    if (accepted && pending.focus) {
      this.applyFocus(pending.focus.side, pending.focus.target, pending.event)
    }
    this.focusArrivedItems()
    if (accepted) {
      this.status.announce(pending.announcement)
    }
    this.checkData()
    this.notify()
  }

  notify() {
    const snapshot = this.getSnapshot()
    if (snapshot.version === this.notifiedVersion) {
      return
    }
    this.notifiedVersion = snapshot.version
    this.listeners.forEach((listener) => listener())
  }

  registerSide(side: TransferListSide) {
    this.sideCounts[side] += 1
    if (this.sideCounts[side] > 1) {
      this.warnOnce(`side:${side}`, getSecondSideWarning(side))
    }
    return () => {
      this.sideCounts[side] -= 1
    }
  }

  registerAction() {
    this.actionCount += 1
    return () => {
      this.actionCount -= 1
    }
  }

  registerList(
    side: TransferListSide,
    element: HTMLElement,
    getOptions: () => TransferListListOptions,
  ) {
    const listener = (event: KeyboardEvent) => this.handleListKeyDown(side, event)
    const onFocusIn = (event: FocusEvent) => {
      this.listFocused[side] = getTarget(event) === element
    }
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget !== null) {
        this.listFocused[side] = false
      }
    }
    element.addEventListener('keydown', listener, true)
    element.addEventListener('focusin', onFocusIn)
    element.addEventListener('focusout', onFocusOut)
    const entry: ListEntry = {
      element,
      getOptions,
      removeListener: () => {
        element.removeEventListener('keydown', listener, true)
        element.removeEventListener('focusin', onFocusIn)
        element.removeEventListener('focusout', onFocusOut)
        this.listFocused[side] = false
      },
    }
    this.lists[side]?.removeListener()
    this.lists[side] = entry
    const options = getOptions()
    if (options.selectionControlled && !options.hasSelectionChangeHandler) {
      this.warnOnce(`selection:${side}`, SELECTION_CONTROLLED_WARNING)
    }
    return () => {
      entry.removeListener()
      if (this.lists[side] === entry) {
        delete this.lists[side]
      }
    }
  }

  registerLabel(side: TransferListSide, element: HTMLElement) {
    this.labelElements[side] = element
    return () => {
      if (this.labelElements[side] === element) {
        delete this.labelElements[side]
      }
    }
  }

  registerFilter(side: TransferListSide, element: HTMLElement) {
    this.filterElements[side] = element
    return () => {
      if (this.filterElements[side] === element) {
        delete this.filterElements[side]
      }
    }
  }

  registerItem(side: TransferListSide, element: HTMLElement, item: unknown) {
    const entry = { item }
    this.itemElements[side].set(element, entry)
    if (process.env.NODE_ENV !== 'production') {
      const params = this.getParams()
      const sides = getTransferListSides({
        items: params.items,
        value: params.value,
        comparer: params.comparer,
      })
      if (!sides[side].some((entryItem) => this.matches(entryItem, item))) {
        const name = serializeValue(item)
        this.warnOnce(`item:${side}:${name}`, getItemSideWarning(name, side))
      }
    }
    if (this.pendingFocus?.side === side && this.matches(this.pendingFocus.item, item)) {
      this.focusTimeout.start(0, () => this.flushPendingFocus())
    }
    return () => {
      if (this.itemElements[side].get(element) === entry) {
        this.itemElements[side].delete(element)
      }
    }
  }

  warnPartOutsideSide(part: string) {
    this.warnOnce(`outside:${part}`, getOutsideSideWarning(part))
  }

  /** Registers the status region; a released region is emptied, whichever of it and the Root goes first. */
  setStatusElement(element: HTMLElement | null) {
    if (!element) {
      this.status.clear()
    }
    this.status.setStatusElement(element)
  }

  getListLabel(side: TransferListSide) {
    const label = this.labelElements[side]?.textContent?.trim()
    if (label) {
      return label
    }
    return this.lists[side]?.element.getAttribute('aria-label')?.trim() ?? ''
  }

  getActionLabel(action: TransferListActionName) {
    const { to } = getTransferListActionSides(action)
    return getTransferListActionLabel(action, this.getLabels(), this.getListLabel(to))
  }

  private getOrderedItems(side: TransferListSide) {
    const entries = Array.from(this.itemElements[side].entries()).filter(
      ([element]) => element.isConnected,
    )
    entries.sort(([a], [b]) =>
      a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    return entries
  }

  private findElement(side: TransferListSide, item: unknown) {
    for (const [element, entry] of this.itemElements[side]) {
      if (element.isConnected && this.matches(entry.item, item)) {
        return element
      }
    }
    return null
  }

  private findItem(side: TransferListSide, target: EventTarget | null) {
    let node = target as Node | null
    const list = this.lists[side]?.element
    while (node && node !== list) {
      const entry = this.itemElements[side].get(node as HTMLElement)
      if (entry) {
        return { element: node as HTMLElement, item: entry.item }
      }
      node = node.parentNode
    }
    return null
  }

  private isItemEnabled(item: unknown) {
    return !this.getParams().isItemDisabled?.(item)
  }

  private focusFirstItem(side: TransferListSide) {
    const first = this.getOrderedItems(side).find(([, entry]) => this.isItemEnabled(entry.item))
    if (first) {
      first[0].focus()
      return true
    }
    return false
  }

  /** The element the source List's tab stop is: its focusable Item, else the List. */
  getSourceTabStop(): HTMLElement | null {
    const ordered = this.getOrderedItems('source').filter(([, entry]) =>
      this.isItemEnabled(entry.item),
    )
    const stop = ordered.find(([element]) => element.tabIndex === 0) ?? ordered[0]
    return stop?.[0] ?? this.lists.source?.element ?? null
  }

  focusSourceTabStop() {
    this.getSourceTabStop()?.focus()
  }

  private applyFocus(
    side: TransferListSide,
    target: TransferListFocusTarget,
    event: Event | undefined,
  ) {
    const list = this.lists[side]
    if (!list) {
      return
    }
    if (target.type === 'list') {
      list.element.focus()
      return
    }
    const element = this.findElement(side, target.item)
    if (element) {
      if (activeElement(ownerDocument(element)) !== element) {
        element.focus()
      }
      return
    }
    const options = list.getOptions()
    if (options.virtualized) {
      this.pendingFocus = { side, item: target.item }
      const index = this.getSnapshot().shown[side].findIndex((item) =>
        this.matches(item, target.item),
      )
      options.onItemHighlighted?.(target.item, { reason: 'keyboard', index, event })
    }
  }

  private flushPendingFocus() {
    const pending = this.pendingFocus
    if (!pending) {
      return
    }
    const element = this.findElement(pending.side, pending.item)
    if (!element) {
      return
    }
    this.pendingFocus = null
    const doc = ownerDocument(element)
    const active = activeElement(doc)
    const list = this.lists[pending.side]?.element ?? null
    if (!active || active === doc.body || contains(list, active)) {
      element.focus()
    }
  }

  private focusArrivedItems() {
    SIDES.forEach((side) => {
      const list = this.lists[side]?.element
      if (!list) {
        return
      }
      const doc = ownerDocument(list)
      const active = activeElement(doc)
      const lostFocus = this.listFocused[side] && (!active || active === doc.body)
      if (active !== list && !lostFocus) {
        return
      }
      if (this.focusFirstItem(side)) {
        this.listFocused[side] = false
      }
    })
  }

  move(
    action: TransferListActionName,
    reason: TransferListChangeEventReason,
    event?: Event,
    options: {
      cause?: TransferListMoveCause
      focused?: unknown
      dropIndex?: number
      focusSide?: TransferListSide
      selection?: unknown[]
    } = {},
  ): boolean {
    const params = this.getParams()
    const cause = options.cause ?? 'action'
    if (params.disabled || params.readOnly) {
      return false
    }
    if ((action === 'moveUp' || action === 'moveDown') && !params.reorderable) {
      return false
    }
    const snapshot = this.getSnapshot()
    const result = getTransferListMove({
      action,
      cause,
      value: params.value,
      sourceSelection: params.getSelection('source'),
      targetSelection: params.getSelection('target'),
      sourceShown: snapshot.shown.source,
      targetShown: snapshot.shown.target,
      focused: options.focused,
      isItemDisabled: params.isItemDisabled,
      comparer: params.comparer,
      dropIndex: options.dropIndex,
    })
    if (!result) {
      return false
    }
    const details = createChangeEventDetails(reason, event, undefined, {
      action: result.action,
      items: result.moved,
      from: result.from,
      to: result.to,
    }) as TransferListChangeEventDetails
    const before = params.value
    params.setValue(result.value, details)
    if (details.isCanceled) {
      return false
    }
    if (options.selection) {
      const restored = getTransferListSelectionAfterMove({
        selection: options.selection,
        moved: result.moved,
        comparer: params.comparer,
      })
      const current = params.getSelection(result.from)
      if (!sameArray(restored, current, params.comparer)) {
        this.lastPruned[result.from] = current
        params.setSelection(result.from, restored, createChangeEventDetails(REASONS.none, event))
      }
    }
    let focus: PendingMove['focus'] = null
    if (options.focusSide && options.focused !== undefined) {
      focus = {
        side: options.focusSide,
        target:
          result.from === result.to
            ? { type: 'item', item: options.focused }
            : getTransferListFocusAfterMove({
                shown: snapshot.shown[options.focusSide],
                focused: options.focused,
                moved: result.moved,
                comparer: params.comparer,
              }),
      }
    }
    this.filterStatusTimeout.clear()
    this.pending = { before, event, focus, announcement: this.getMoveAnnouncement(result) }
    this.pendingTimeout.start(0, () => {
      this.pending = null
    })
    return true
  }

  private getMoveAnnouncement(result: {
    value: unknown[]
    moved: unknown[]
    from: TransferListSide
    to: TransferListSide
  }) {
    const params = this.getParams()
    const labels = this.getLabels()
    const count = result.moved.length
    const name = params.itemToStringLabel(result.moved[0])
    if (result.from === result.to) {
      return getTransferListAnnouncement('reordered', labels, {
        count,
        name,
        position: getListPosition(result.value, result.moved[0], params.comparer),
        total: result.value.length,
      })
    }
    return getTransferListAnnouncement('moved', labels, {
      count,
      name,
      list: this.getListLabel(result.to),
    })
  }

  private handleListKeyDown(side: TransferListSide, event: KeyboardEvent) {
    if (event.defaultPrevented) {
      return
    }
    const params = this.getParams()
    const target = getTarget(event)
    const found = this.findItem(side, target)
    if (!found || isEditableTarget(target, found.element)) {
      return
    }
    const { key } = event
    const blocked = params.disabled || params.readOnly
    const plain = !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey
    const moveOptions = { cause: 'key' as const, focused: found.item, focusSide: side }
    if (key === 'Enter') {
      event.preventDefault()
      if (!blocked) {
        this.move(
          side === 'source' ? 'moveToTarget' : 'moveToSource',
          REASONS.keyboard,
          event,
          moveOptions,
        )
      }
      return
    }
    if (side !== 'target') {
      return
    }
    if ((key === 'Delete' || key === 'Backspace') && plain) {
      event.preventDefault()
      if (!blocked) {
        this.move('moveToSource', REASONS.keyboard, event, moveOptions)
      }
      return
    }
    if (
      (key === 'ArrowUp' || key === 'ArrowDown') &&
      event.altKey &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      params.reorderable &&
      !blocked
    ) {
      event.preventDefault()
      this.move(key === 'ArrowUp' ? 'moveUp' : 'moveDown', REASONS.keyboard, event, moveOptions)
    }
  }

  /** Whether the item can be dragged: `allowDrag`, not disabled or read-only, the item enabled. */
  isItemDraggable(item: unknown) {
    const params = this.getParams()
    return params.allowDrag && !params.disabled && !params.readOnly && this.isItemEnabled(item)
  }

  itemClick(side: TransferListSide, item: unknown, raw: unknown) {
    const event = toNativeEvent(raw as never) as MouseEvent
    if (event.detail <= 1) {
      this.clickRecord = { side, item, selection: this.getParams().getSelection(side).slice() }
    }
  }

  itemDoubleClick(side: TransferListSide, item: unknown, raw: unknown) {
    const current = this.getParams()
    if (
      !current.moveOnDoubleClick ||
      current.disabled ||
      current.readOnly ||
      !this.isItemEnabled(item)
    ) {
      return
    }
    const record =
      this.clickRecord?.side === side && this.matches(this.clickRecord.item, item)
        ? this.clickRecord
        : null
    this.clickRecord = null
    this.move(
      side === 'source' ? 'moveToTarget' : 'moveToSource',
      REASONS.pointer,
      toNativeEvent(raw as never),
      {
        cause: 'doubleClick',
        focused: item,
        focusSide: side,
        selection: record?.selection,
      },
    )
  }

  itemDragStart(side: TransferListSide, item: unknown, raw: unknown) {
    if (!this.isItemDraggable(item)) {
      return
    }
    const event = toNativeEvent(raw as never) as DragEvent
    const element = getTarget(event) as HTMLElement | null
    const found = this.findItem(side, element)
    const snapshot = this.getSnapshot()
    const current = this.getParams()
    const shown = snapshot.shown[side]
    const selection = current.getSelection(side)
    const selected = selection.some((entry) => this.matches(entry, item))
    const items = selected
      ? shown.filter(
          (entry) =>
            this.isItemEnabled(entry) && selection.some((chosen) => this.matches(chosen, entry)),
        )
      : [item]
    if (!found) {
      event.preventDefault()
      return
    }
    this.drag = { side, item, items, element: found.element, dropped: false }
    if (activeElement(ownerDocument(found.element)) !== found.element) {
      found.element.focus({ preventScroll: true })
    }
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      try {
        event.dataTransfer.setData(
          'text/plain',
          items.map((entry) => current.itemToStringLabel(entry)).join('\n'),
        )
      } catch {
        // Some environments keep the data store read-only.
      }
    }
    this.touchDrag()
  }

  itemDragEnd() {
    const drag = this.drag
    this.endDrag()
    if (drag && !drag.dropped) {
      this.status.announce(this.getLabels().dragCanceled)
      if (drag.element.isConnected) {
        drag.element.focus({ preventScroll: true })
      }
    }
  }

  listDragOver(side: TransferListSide, raw: unknown) {
    if (!this.getParams().allowDrag) {
      return
    }
    const event = toNativeEvent(raw as never) as DragEvent
    const list = this.lists[side]?.element
    const drag = this.drag
    if (!list || !drag) {
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'none'
      }
      return
    }
    const target = this.getDropTarget(side, event)
    const scrollFrom =
      getTarget(event) === list
        ? ((list.firstElementChild as HTMLElement | null) ?? list)
        : (getTarget(event) as HTMLElement)
    autoScrollOnDrag(scrollFrom, event, this.getAxis(side))
    if (!target) {
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'none'
      }
      this.setDropTarget(null)
      return
    }
    event.preventDefault()
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move'
    }
    this.setDropTarget(target)
  }

  listDragLeave(side: TransferListSide, raw: unknown) {
    if (!this.getParams().allowDrag) {
      return
    }
    const list = this.lists[side]?.element
    const related = (raw as { relatedTarget: Element | null }).relatedTarget
    if (!list || (related && contains(list, related))) {
      return
    }
    if (this.dropTarget?.side === side) {
      this.setDropTarget(null)
    }
  }

  listDrop(side: TransferListSide, raw: unknown) {
    if (!this.getParams().allowDrag) {
      return
    }
    const event = toNativeEvent(raw as never) as DragEvent
    const drag = this.drag
    const target = drag ? this.getDropTarget(side, event) : null
    if (!drag || !target) {
      return
    }
    event.preventDefault()
    drag.dropped = true
    const current = this.getParams()
    let dropIndex: number | undefined
    if (side === 'target' && target.position) {
      const index = current.value.findIndex((entry) => this.matches(entry, target.item))
      dropIndex = target.position === 'after' ? index + 1 : index
    } else if (side === 'target' && drag.side === 'target') {
      dropIndex = current.value.length
    }
    const action: TransferListActionName =
      drag.side === 'source' ? 'moveToTarget' : side === 'source' ? 'moveToSource' : 'moveDown'
    this.move(action, REASONS.drop, event, { cause: 'drop', focused: drag.item, dropIndex })
    this.endDrag()
  }

  private getAxis(side: TransferListSide): 'block' | 'inline' {
    return this.lists[side]?.getOptions().orientation === 'horizontal' ? 'inline' : 'block'
  }

  private getDropTarget(side: TransferListSide, event: DragEvent): TransferListDropTarget | null {
    const drag = this.drag
    const params = this.getParams()
    if (!drag) {
      return null
    }
    if (drag.side === side && !(side === 'target' && params.reorderable)) {
      return null
    }
    if (side === 'target' && params.reorderable) {
      const found = this.findItem(side, getTarget(event))
      if (found) {
        return { side, item: found.item, position: this.measureDrop(side, found.element, event) }
      }
    }
    return { side, item: null, position: null }
  }

  private measureDrop(side: TransferListSide, element: HTMLElement, event: DragEvent) {
    const rect = element.getBoundingClientRect()
    const inline = this.getAxis(side) === 'inline'
    const size = inline ? rect.width : rect.height
    const offset = inline
      ? this.getParams().direction === 'rtl'
        ? rect.right - event.clientX
        : event.clientX - rect.left
      : event.clientY - rect.top
    return getTreeDropPosition({ offset, size, acceptsInside: false }) as TransferListDropPosition
  }

  private setDropTarget(target: TransferListDropTarget | null) {
    const current = this.dropTarget
    const same =
      (target === null && current === null) ||
      (target !== null &&
        current !== null &&
        target.side === current.side &&
        target.position === current.position &&
        (target.item === null
          ? current.item === null
          : current.item !== null && this.matches(target.item, current.item)))
    if (!same) {
      this.dropTarget = target
      this.touchDrag()
    }
  }

  private endDrag() {
    if (!this.drag && !this.dropTarget) {
      return
    }
    this.drag = null
    this.dropTarget = null
    this.touchDrag()
  }

  private touchDrag() {
    this.dragVersion += 1
    this.notify()
  }

  filterKeyDown(side: TransferListSide, raw: unknown) {
    const event = toNativeEvent(raw as never) as KeyboardEvent
    const current = this.getParams()
    if (
      event.key === 'ArrowDown' &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey
    ) {
      if (this.focusFirstItem(side)) {
        event.preventDefault()
      }
      return
    }
    if (event.key === 'Escape') {
      if (current.getQuery(side) !== '') {
        event.preventDefault()
        event.stopPropagation()
        current.setQuery(side, '', createChangeEventDetails(REASONS.inputClear, event))
      }
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
    }
  }

  onQueryChange(side: TransferListSide) {
    const filter = this.filterElements[side]
    if (!filter || activeElement(ownerDocument(filter)) !== filter) {
      this.filterStatusTimeout.clear()
      return
    }
    this.filterStatusTimeout.start(TRANSFER_LIST_FILTER_STATUS_DELAY, () => {
      if (!this.mounted) {
        return
      }
      const count = this.getSnapshot().shown[side].length
      this.status.announce(getTransferListAnnouncement('filtered', this.getLabels(), { count }))
    })
  }

  actionClick(action: TransferListActionName, raw: unknown) {
    if (!this.getSnapshot().applicable[action]) {
      return
    }
    this.move(action, REASONS.triggerPress, toNativeEvent(raw as never), { cause: 'action' })
  }

  private attachForm() {
    this.detachForm()
    const params = this.getParams()
    this.formId = params.form
    const root = this.root
    if (!root) {
      return
    }
    let form: Element | null
    if (params.form) {
      const scope = root.getRootNode() as Document | ShadowRoot
      form =
        typeof scope.getElementById === 'function'
          ? scope.getElementById(params.form)
          : ownerDocument(root).getElementById(params.form)
    } else {
      form = closest(root, 'form')
    }
    if (form?.tagName !== 'FORM') {
      return
    }
    this.formElement = form as HTMLFormElement
    this.formElement.addEventListener('reset', this.handleReset)
  }

  private detachForm() {
    this.formElement?.removeEventListener('reset', this.handleReset)
    this.formElement = null
  }

  private handleReset = (event: Event) => {
    if (getTarget(event) !== this.formElement) {
      return
    }
    this.resetTimeout.start(0, () => {
      if (event.defaultPrevented || !this.mounted) {
        return
      }
      const params = this.getParams()
      if (!sameArray(params.defaultValue, params.value, params.comparer)) {
        params.setValue(
          params.defaultValue.slice(),
          createChangeEventDetails(REASONS.none, event) as TransferListChangeEventDetails,
        )
      }
      SIDES.forEach((side) => {
        const defaultSelection = params.getDefaultSelection(side)
        if (!sameArray(defaultSelection, params.getSelection(side), params.comparer)) {
          params.setSelection(
            side,
            defaultSelection.slice(),
            createChangeEventDetails(REASONS.none, event),
          )
        }
        const defaultQuery = params.getDefaultQuery(side)
        if (defaultQuery !== params.getQuery(side)) {
          params.setQuery(side, defaultQuery, createChangeEventDetails(REASONS.none, event))
        }
      })
    })
  }

  private checkData() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const params = this.getParams()
    if (params.items === this.checkedItems && params.value === this.checkedValue) {
      return
    }
    this.checkedItems = params.items
    this.checkedValue = params.value
    const { items, value, comparer } = params
    for (let index = 0; index < items.length; index += 1) {
      for (let other = index + 1; other < items.length; other += 1) {
        if (compareItemEquality(items[index], items[other], comparer)) {
          const name = serializeValue(items[index])
          this.warnOnce(`duplicate:${name}`, getDuplicateItemWarning(name))
        }
      }
    }
    value.forEach((entry) => {
      if (!items.some((item) => compareItemEquality(item, entry, comparer))) {
        const name = serializeValue(entry)
        this.warnOnce(`missing:${name}`, getMissingValueWarning(name))
      }
    })
  }

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) {
      return
    }
    this.warned.add(key)
    warn(message)
  }
}

function isNamedInput(element: HTMLElement) {
  const labels = (element as HTMLInputElement).labels
  return hasAccessibleName(element) || Boolean(labels && labels.length > 0)
}

const GROUP_NAME_WARNING =
  'TransferList: the group has no accessible name, so a screen reader announces its two lists ' +
  'without saying what they choose. Wrap it in a Field with a Field.Label, place it in a ' +
  'Fieldset with a Fieldset.Legend, or pass `aria-label` or `aria-labelledby` to ' +
  'TransferList.Root.'

const NO_ACTION_WARNING =
  'TransferList: the Root has no TransferList.Action, so a pointer user can move items only by ' +
  'double click or drag, which nothing on the page shows. Render at least a `moveToTarget` and a ' +
  '`moveToSource` TransferList.Action inside TransferList.Root.'

const FILTER_NAME_WARNING =
  'TransferList: a TransferList.Filter has no accessible name, so a screen reader announces an ' +
  'unnamed search field; a placeholder is not a name. Give it a `<label>`, or pass `aria-label` ' +
  'or `aria-labelledby` to TransferList.Filter.'

const CONTROLLED_WARNING =
  'TransferList: `value` is set without `onValueChange`, so every move of the user is lost and ' +
  'the lists never change. Pass `onValueChange` to TransferList.Root to update the value, use ' +
  '`defaultValue` for an uncontrolled list, or set `readOnly`.'

const SELECTION_CONTROLLED_WARNING =
  'TransferList: `selection` is set without `onSelectionChange` on a TransferList.List, so the ' +
  'items the user selects are never selected. Pass `onSelectionChange` to update the selection, ' +
  'or use `defaultSelection` for an uncontrolled one.'

function getSecondSideWarning(side: TransferListSide) {
  const part = side === 'source' ? 'TransferList.Source' : 'TransferList.Target'
  return (
    `TransferList: more than one ${part} is rendered in one Root, so the moves act on one of ` +
    `their Lists only. Render one ${part} per TransferList.Root.`
  )
}

function getOutsideSideWarning(part: string) {
  return (
    `TransferList: a TransferList.${part} is rendered outside TransferList.Source and ` +
    'TransferList.Target, so it has no list to act on and renders as if it were in the ' +
    `available side. Place TransferList.${part} inside TransferList.Source or TransferList.Target.`
  )
}

function getItemSideWarning(name: string, side: TransferListSide) {
  return (
    `TransferList: a TransferList.Item with the value ${name} is rendered in the ${side} List, ` +
    'but that value is on the other side, so moves and selection never reach it. Render each ' +
    'List from the items its children function receives.'
  )
}

function getMissingValueWarning(name: string) {
  return (
    `TransferList: the value entry ${name} of TransferList.Root is not one of \`items\`, so it ` +
    'is shown in the chosen List but can never return to the available one. Add it to ' +
    '`items`, or pass `isItemEqualToValue` when the entries are objects that are not the same ' +
    'instances.'
  )
}

function getDuplicateItemWarning(name: string) {
  return (
    `TransferList: two entries of \`items\` of TransferList.Root are equal (${name}), so moving ` +
    'one moves both. Give every item a unique identity, or pass `isItemEqualToValue` that ' +
    'tells them apart.'
  )
}
