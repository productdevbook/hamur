import {
  REASONS,
  canCascaderItemOpen,
  compareItemEquality,
  createChangeEventDetails,
  createTreeModelFromItems,
  createTreeValueMatcher,
  getCascaderAnnouncement,
  getCascaderColumns,
  getCascaderFirstChild,
  getCascaderInitialHighlight,
  getCascaderLabels,
  getCascaderKeyAction,
  getCascaderOpenPath,
  getCascaderPath,
  getCascaderPathText,
  getCascaderResults,
  getCascaderValueText,
  getListboxTargetIndex,
  getListboxValueAfterPress,
  getTreeCascadeChanges,
  getTreeCheckedStates,
  getTreeSelectTriggerAriaProps,
  getTreeSelectedValues,
  defaultItemEquality,
  isCascaderFiltering,
  isCascaderItemSelectable,
  isCascaderParent,
  isCascaderPointerHeadingTo,
  isCascaderValueIn,
  normalizeTreeCascadeValue,
  isTreeDirty,
  isTreeFilled,
  projectTreeCascadeValue,
  styleToString,
  toNativeEvent,
  toggleTreeChecked,
} from '@hamur/ui-core'
import type {
  CascaderColumn,
  CascaderLabels,
  ItemEqualityComparer,
  ListboxMove,
  Props,
  TreeCascadeValue,
  TreeCheckedState,
  TreeModel,
  TreeNode,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Typeahead } from './popups/typeahead'
import { Timeout } from './popups/timeout'
import { LiveStatus } from './live-status'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  FieldState,
  PartContext,
  PartNode,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { eventAt } from './event-at'
import { getFilter } from './filter'
import { getTreeHiddenInputs } from './tree'
import { createVirtualizerRegistryGroup } from './virtualizer-host'
import type { VirtualizerRegistryGroup } from './virtualizer-host'
import type { PickerPopover } from './picker-primitive'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * The DOM glue of Cascader (decision 52, `docs/design/log/cascader.md`): the highlight and the open
 * path it drives, the order of a move (render the path, then focus), the keys of a column and of
 * the Input, roving focus or the Input's virtual highlight, the scroll into view, presses on items
 * and indicators, hover with its delay and the safe triangle, `loadChildren` with an AbortSignal,
 * the status region and the form's `reset`. The adapters hold the value, the query and the popup's
 * open state, and render the columns `getColumns` returns.
 */

/** What moved the highlight. */
export type CascaderHighlightReason = 'keyboard' | 'pointer' | 'none'

export interface CascaderHighlightDetails {
  reason: CascaderHighlightReason
  /** The item's index in its column. */
  index: number
  /** The column's level; the results are level 1. */
  level: number
  event: Event | undefined
}

/** The extra fields of a value change's details. */
export interface CascaderValueChangeExtra {
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}

export type CascaderCommitReason = 'item-press' | 'form-reset'

export interface CascaderControllerParams {
  items: readonly unknown[]
  getItemChildren?: ((item: any) => readonly unknown[] | null | undefined) | undefined
  isItemDisabled?: ((item: any) => boolean) | undefined
  isItemSelectable?: ((item: any) => boolean) | undefined
  itemToStringLabel?: ((item: any) => string) | undefined
  isItemEqualToValue: ItemEqualityComparer
  multiple: boolean
  /** `cascade` with `multiple`. */
  cascade: boolean
  cascadeValue: TreeCascadeValue
  disallowEmptySelection: boolean
  allowParentSelection: boolean
  disabled: boolean
  readOnly: boolean
  loopFocus: boolean
  direction: 'ltr' | 'rtl'
  separator: string
  virtualized: boolean
  expandOnHover: boolean
  expandDelay: number
  labels: CascaderLabels
  locale?: Intl.LocalesArgument | undefined
  defaultValue: unknown
  loadChildren?:
    | ((
        item: any,
        options: { signal: AbortSignal },
      ) => Promise<readonly unknown[] | void> | unknown)
    | undefined
  onLoadChildrenError?: ((item: any, error: unknown) => void) | undefined
  /** The controlled highlight; `undefined` leaves it to the controller. */
  highlightedValue: unknown
  onHighlightChange?: ((value: any) => void) | undefined
  onItemHighlighted?: ((value: any, details: CascaderHighlightDetails) => void) | undefined
  /** `roving` moves DOM focus through the items; `virtual` keeps it in the Input. */
  focusMode: 'roving' | 'virtual'
  /** Whether the Input's query shows the results. */
  filtering: boolean
  query: string
  filter: ((item: any, query: string, itemToString: (item: any) => string) => boolean) | null
  filteredItems?: readonly unknown[] | undefined
  getValue(): unknown
  /** Reports a new value; the adapter builds the details and commits unless canceled. */
  commit(
    value: unknown,
    reason: CascaderCommitReason,
    event: Event,
    extra: CascaderValueChangeExtra,
  ): void
  /** A single choice was made; `close` when it closes the popup (decisions 15 and 16). */
  onChoose?: ((value: unknown, event: Event, close: boolean) => void) | undefined
  /** The form was reset. */
  onReset?: ((event: Event) => void) | undefined
  /** The controller's own state changed (highlight, loading): render again. */
  onStateChange(): void
}

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface CascaderKeyboardEvent {
  key: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
  defaultPrevented?: boolean | undefined
  nativeEvent?: Event | undefined
  preventDefault(): void
  stopPropagation(): void
}

/** What an item renders. */
export interface CascaderItemInfo {
  /** Whether the item is in the model, or in the results. */
  known: boolean
  level: number
  posinset: number
  setsize: number
  isParent: boolean
  /** On the open path with its column shown. */
  expanded: boolean
  selectable: boolean
  selected: boolean
  checked: TreeCheckedState
  disabled: boolean
  highlighted: boolean
  loading: boolean
  loadError: boolean
}

interface Snapshot {
  model: TreeModel
  results: unknown[] | null
  highlighted: unknown
  path: TreeNode[]
  columns: CascaderColumn[]
  checked: Map<TreeNode, TreeCheckedState> | null
  selected: (value: unknown) => boolean
}

const NO_STORE = { select: () => null }
/** How long a pointer heading into the next column may rest on a sibling before it counts. */
const SAFE_TRIANGLE_DELAY = 300

/** A list of values compared with the cascader's comparer. */
class ValueList {
  values: unknown[] = []

  constructor(private readonly getComparer: () => ItemEqualityComparer) {}

  has(value: unknown) {
    return isCascaderValueIn(this.values, value, this.getComparer())
  }

  add(value: unknown) {
    if (!this.has(value)) {
      this.values = [...this.values, value]
    }
  }

  delete(value: unknown) {
    const comparer = this.getComparer()
    this.values = this.values.filter((entry) => !compareItemEquality(entry, value, comparer))
  }
}

export class CascaderController {
  private items = new Map<HTMLElement, () => unknown>()
  private internal: unknown = undefined
  private fallback: 'first' | 'last' = 'first'
  private modelKey: unknown[] = []
  private model: TreeModel | null = null
  private snapshotKey: unknown[] = []
  private snapshot: Snapshot | null = null
  private loads: Array<{ value: unknown; controller: AbortController }> = []
  private loadErrors: ValueList
  private emptied: ValueList
  private pendingEnter: unknown = undefined
  private focusPending = false
  private focusInside = false
  private lastSynced: unknown = undefined
  private asked: unknown = undefined
  private activeId: string | undefined = undefined
  private columnsElement: HTMLElement | null = null
  private inputElement: HTMLInputElement | null = null
  private status = new LiveStatus()
  private typeahead: Typeahead
  private typeaheadLabels: Array<string | null> = []
  private typeaheadItems: unknown[] = []
  private typeaheadIndex = -1
  private hoverTimer = new Timeout()
  private hoverValue: unknown = undefined
  private exitPoint: { x: number; y: number } | null = null
  private handled = new WeakSet<Event>()
  private form: HTMLFormElement | null = null

  constructor(private readonly getParams: () => CascaderControllerParams) {
    const comparer = () => this.getParams().isItemEqualToValue
    this.loadErrors = new ValueList(comparer)
    this.emptied = new ValueList(comparer)
    this.typeahead = new Typeahead(
      () => ({
        store: NO_STORE,
        open: false,
        listRef: { current: this.typeaheadLabels },
        elementsRef: undefined,
        activeIndex: this.typeaheadIndex,
        selectedIndex: null,
        disabledIndices: undefined,
        onMatch: (index: number, event: any) => {
          this.moveTo(this.typeaheadItems[index], 'keyboard', toNativeEvent(event))
        },
        onTyping: undefined,
        resetMs: 750,
      }),
      -1,
    )
  }

  dispose() {
    this.abortLoads(() => true)
    this.hoverTimer.clear()
    this.typeahead.dispose()
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = null
  }

  // -------------------------------------------------------------------------------------------
  // Model and snapshot
  // -------------------------------------------------------------------------------------------

  private matches(a: unknown, b: unknown) {
    return (
      a !== undefined &&
      b !== undefined &&
      compareItemEquality(a, b, this.getParams().isItemEqualToValue)
    )
  }

  private notify() {
    this.getParams().onStateChange()
  }

  /** The model of `items`, with children that loaded empty made leaves. */
  getModel(): TreeModel {
    const params = this.getParams()
    const key = [
      params.items,
      params.getItemChildren,
      params.isItemDisabled,
      params.itemToStringLabel,
      params.isItemEqualToValue,
      this.emptied.values,
    ]
    if (this.model && sameList(key, this.modelKey)) {
      return this.model
    }
    const { getItemChildren } = params
    const emptied = this.emptied
    this.modelKey = key
    this.model = createTreeModelFromItems(params.items, {
      getItemChildren: (item) => {
        const children = getItemChildren?.(item)
        return children === null && emptied.has(item) ? [] : children
      },
      isItemDisabled: params.isItemDisabled,
      itemToStringLabel: params.itemToStringLabel,
      isItemEqualToValue: params.isItemEqualToValue,
    })
    return this.model
  }

  private isSelectable(node: TreeNode) {
    const params = this.getParams()
    return isCascaderItemSelectable(node, {
      allowParentSelection: params.allowParentSelection,
      isItemSelectable: params.isItemSelectable,
      multiple: params.multiple,
      cascade: params.cascade,
    })
  }

  private isValueSelectable(value: unknown, model: TreeModel) {
    const node = model.find(value)
    if (node) {
      return this.isSelectable(node)
    }
    const { isItemSelectable } = this.getParams()
    return isItemSelectable ? isItemSelectable(value) : true
  }

  private getSnapshot(): Snapshot {
    const params = this.getParams()
    const model = this.getModel()
    const value = params.getValue()
    const key = [
      model,
      value,
      params.multiple,
      params.cascade,
      params.allowParentSelection,
      params.isItemSelectable,
      params.highlightedValue,
      params.filtering,
      params.query,
      params.filter,
      params.filteredItems,
      params.separator,
      this.internal,
      this.fallback,
      this.loads,
    ]
    if (this.snapshot && sameList(key, this.snapshotKey)) {
      return this.snapshot
    }
    const results = params.filtering
      ? getCascaderResults(model, params.query, {
          filter: params.filter,
          filteredItems: params.filteredItems,
          isSelectable: (node) => this.isSelectable(node),
          separator: params.separator,
          itemToStringLabel: params.itemToStringLabel,
        })
      : null
    const selectedValues = getTreeSelectedValues(value, params.multiple)
    let highlighted: unknown
    const candidate =
      params.highlightedValue !== undefined ? params.highlightedValue : this.internal
    if (results) {
      highlighted =
        candidate !== undefined && isCascaderValueIn(results, candidate, params.isItemEqualToValue)
          ? candidate
          : (results.find((item) => !model.find(item)?.disabled) ?? results[0] ?? null)
    } else {
      highlighted =
        candidate !== undefined
          ? candidate
          : getCascaderInitialHighlight(model, selectedValues, this.fallback)
    }
    const checked = params.cascade
      ? getTreeCheckedStates(model, normalizeTreeCascadeValue(model, selectedValues), {
          countDisabled: true,
        })
      : null
    const isSelected = createTreeValueMatcher(selectedValues, params.isItemEqualToValue)
    this.snapshotKey = key
    this.snapshot = {
      model,
      results,
      highlighted,
      path: results ? [] : getCascaderOpenPath(model, highlighted),
      columns: getCascaderColumns(model, highlighted, {
        results,
        isLoading: (item) => this.isLoading(item),
      }),
      checked,
      selected: isSelected,
    }
    return this.snapshot
  }

  /** The columns to render, the first one first; the results alone while searching. */
  getColumns(): CascaderColumn[] {
    return this.getSnapshot().columns
  }

  /** The highlighted item: the focused one, or the Input's active descendant. */
  getHighlightedValue(): unknown {
    return this.getSnapshot().highlighted
  }

  /** The element of the highlighted item, while it is mounted. */
  getHighlightedElement(): HTMLElement | null {
    return this.getElement(this.getSnapshot().highlighted)
  }

  /** The id of the highlighted item's element after the last commit, for `aria-activedescendant`. */
  getActiveId() {
    return this.activeId
  }

  /** Whether the results, or the first column, have no items. */
  isEmpty() {
    const snapshot = this.getSnapshot()
    return snapshot.results ? snapshot.results.length === 0 : snapshot.model.roots.length === 0
  }

  /** Whether a load is running. */
  isBusy() {
    return this.loads.length > 0
  }

  /** The value's paths, root first (decision 13). */
  getPaths(values: readonly unknown[]): unknown[][] {
    const model = this.getModel()
    return values.map((value) => getCascaderPath(model, value))
  }

  /** The Value's text (decisions 20 and 36). */
  getValueText(value: unknown): string {
    const params = this.getParams()
    return getCascaderValueText(this.getModel(), getTreeSelectedValues(value, params.multiple), {
      separator: params.separator,
      cascade: params.cascade,
      itemToStringLabel: params.itemToStringLabel,
    })
  }

  /** The text of an item: its label, or its path in the results. */
  getItemText(value: unknown, results: boolean): string {
    const params = this.getParams()
    const model = this.getModel()
    if (results) {
      return getCascaderPathText(model, value, params)
    }
    const node = model.find(value)
    return node ? node.label : getCascaderPathText(model, value, params)
  }

  /** The value in the `cascadeValue` form under `cascade`, as the form submits it. */
  getFormValue(): unknown {
    const params = this.getParams()
    const value = params.getValue()
    if (!params.cascade) {
      return value
    }
    const model = this.getModel()
    return projectTreeCascadeValue(
      model,
      normalizeTreeCascadeValue(model, getTreeSelectedValues(value, true)),
      params.cascadeValue,
      { countDisabled: true },
    )
  }

  /** What an item renders, from its column. */
  getItemInfo(value: unknown, column: CascaderColumn | undefined): CascaderItemInfo {
    const snapshot = this.getSnapshot()
    const { model } = snapshot
    const node = model.find(value)
    const results = Boolean(column?.results)
    const highlighted = this.matches(snapshot.highlighted, value)
    let level = node?.level ?? 1
    let posinset = node?.posinset ?? 1
    let setsize = node?.setsize ?? 1
    if (results && column) {
      const index = column.items.findIndex((item) => this.matches(item, value))
      level = 1
      posinset = index + 1
      setsize = column.items.length
    }
    const isParent = !results && node != null && isCascaderParent(node)
    return {
      known: node != null || results,
      level,
      posinset,
      setsize,
      isParent,
      expanded: isParent && canCascaderItemOpen(node!) && snapshot.path.includes(node!),
      selectable: this.isValueSelectable(value, model),
      selected: snapshot.selected(value),
      checked: (node && snapshot.checked?.get(node)) ?? 'unchecked',
      disabled: Boolean(node?.disabled),
      highlighted,
      loading: this.isLoading(value),
      loadError: this.loadErrors.has(value),
    }
  }

  // -------------------------------------------------------------------------------------------
  // Registry and focus
  // -------------------------------------------------------------------------------------------

  /** Registers a mounted item; returns the cleanup for when it unmounts. */
  registerItem = (element: HTMLElement, getValue: () => unknown) => {
    this.items.set(element, getValue)
    if (this.focusPending && this.matches(getValue(), this.getSnapshot().highlighted)) {
      this.applyFocus(element)
    }
    return () => {
      this.items.delete(element)
    }
  }

  private getElement(value: unknown): HTMLElement | null {
    if (value == null) {
      return null
    }
    for (const [element, getValue] of this.items) {
      if (this.matches(getValue(), value)) {
        return element
      }
    }
    return null
  }

  /** Registers the tree element; `null` when the columns unmount (the popup closed). */
  setColumnsElement(element: HTMLElement | null) {
    this.columnsElement = element
    if (!element) {
      this.hoverTimer.clear()
      this.hoverValue = undefined
    }
  }

  /** Registers `Cascader.Input`: while it is mounted, focus stays in it and the items are highlighted. */
  setInputElement(element: HTMLInputElement | null) {
    this.inputElement = element
  }

  getInputElement() {
    return this.inputElement
  }

  private isVirtual() {
    return this.inputElement != null || this.getParams().focusMode === 'virtual'
  }

  /** Registers the status region, which the loading texts are written into. */
  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  /** The props of the status region: polite, atomic and visually hidden, always mounted. */
  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  private isFocusInside() {
    const columns = this.columnsElement
    if (!columns) {
      return false
    }
    const active = activeElement(ownerDocument(columns))
    if (contains(columns, active)) {
      return true
    }
    return this.focusInside && (active == null || active === ownerDocument(columns).body)
  }

  private applyFocus(element: HTMLElement) {
    this.focusPending = false
    if (this.isVirtual()) {
      return
    }
    if (activeElement(ownerDocument(element)) !== element) {
      element.focus({ preventScroll: true })
    }
    element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  /** Focuses the highlighted item (the inline view's Field focus). */
  focusHighlighted() {
    const element = this.getHighlightedElement()
    element?.focus()
    return element != null
  }

  /**
   * Call after every commit: starts or aborts the loads the highlight asks for, enters a parent
   * whose children arrived, asks a virtualized list for the highlighted row, and moves focus to
   * the highlighted item once its path rendered (decision 6).
   */
  sync() {
    if (!this.columnsElement) {
      return
    }
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const { highlighted, model } = snapshot
    const node = highlighted == null || snapshot.results ? undefined : model.find(highlighted)

    this.abortLoads(
      (value) => !this.matches(value, highlighted) && !this.matches(value, this.pendingEnter),
    )
    if (this.pendingEnter !== undefined && !this.matches(this.pendingEnter, highlighted)) {
      this.pendingEnter = undefined
    }
    if (node && this.needsLoad(node) && !this.isLoading(node.value)) {
      if (!this.loadErrors.has(node.value) || this.matches(this.pendingEnter, node.value)) {
        void this.load(node)
      }
    }
    if (node && this.matches(this.pendingEnter, node.value) && node.children !== null) {
      this.pendingEnter = undefined
      const child = getCascaderFirstChild(node)
      if (child && !node.disabled) {
        this.moveTo(child.value, 'keyboard', undefined)
        return
      }
    }

    const element = this.getElement(highlighted)
    if (
      params.virtualized &&
      !element &&
      highlighted != null &&
      !this.matches(this.asked, highlighted)
    ) {
      this.asked = highlighted
      this.reportHighlight(highlighted, 'none', undefined)
    }

    const changed = !this.matches(this.lastSynced, highlighted) || this.lastSynced === undefined
    this.lastSynced = highlighted
    if (changed && !this.isVirtual() && this.isFocusInside()) {
      this.focusPending = true
    }
    if (element) {
      if (this.focusPending) {
        this.applyFocus(element)
      } else if (changed) {
        element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      }
    }
    const activeId = this.isVirtual() ? element?.id || undefined : undefined
    if (activeId !== this.activeId) {
      this.activeId = activeId
      this.notify()
    }
  }

  /** The popup opens: the highlight starts over (decision 30); `last` for Up on the Trigger. */
  onOpen(fallback: 'first' | 'last') {
    this.internal = undefined
    this.fallback = fallback
    this.asked = undefined
    this.lastSynced = undefined
    this.pendingEnter = undefined
    this.focusPending = !this.isVirtual()
  }

  /** The popup closed. */
  onClose() {
    this.abortLoads(() => true)
    this.focusInside = false
    this.internal = undefined
    this.fallback = 'first'
    this.focusPending = false
    this.pendingEnter = undefined
    this.hoverTimer.clear()
    this.hoverValue = undefined
    this.typeahead.sync()
  }

  // -------------------------------------------------------------------------------------------
  // The highlight
  // -------------------------------------------------------------------------------------------

  private reportHighlight(
    value: unknown,
    reason: CascaderHighlightReason,
    event: Event | undefined,
  ) {
    const params = this.getParams()
    if (!params.virtualized || !params.onItemHighlighted) {
      return
    }
    const snapshot = this.getSnapshot()
    let index: number
    let level: number
    if (snapshot.results) {
      index = snapshot.results.findIndex((item) => this.matches(item, value))
      level = 1
    } else {
      const node = snapshot.model.find(value)
      index = node ? node.posinset - 1 : -1
      level = node?.level ?? 1
    }
    params.onItemHighlighted(value, { reason, index, level, event })
  }

  /** Moves the highlight, and with it the open path. */
  moveTo(value: unknown, reason: CascaderHighlightReason, event: Event | undefined) {
    if (value === undefined || this.matches(value, this.getSnapshot().highlighted)) {
      return
    }
    const params = this.getParams()
    this.internal = value
    params.onHighlightChange?.(value)
    if (params.virtualized && !this.getElement(value)) {
      this.asked = value
      this.reportHighlight(value, reason, event)
    }
    if (reason === 'keyboard') {
      this.focusPending = !this.isVirtual()
    }
    this.notify()
  }

  private getColumnOf(value: unknown): unknown[] {
    const snapshot = this.getSnapshot()
    if (snapshot.results) {
      return snapshot.results
    }
    const node = snapshot.model.find(value)
    if (!node) {
      return []
    }
    return (node.parent ? node.parent.children! : snapshot.model.roots).map((entry) => entry.value)
  }

  /** Right: the first enabled child, after its children load (decisions 9 and 21). */
  private enter(node: TreeNode, event: Event | undefined) {
    if (node.disabled) {
      return
    }
    if (node.children === null) {
      if (this.getParams().loadChildren) {
        this.pendingEnter = node.value
        if (!this.isLoading(node.value)) {
          void this.load(node)
        }
      }
      return
    }
    const child = getCascaderFirstChild(node)
    if (child) {
      this.moveTo(child.value, 'keyboard', event)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Choosing
  // -------------------------------------------------------------------------------------------

  /** Selects or toggles an item; returns whether it could. */
  private choose(value: unknown, event: Event, close: boolean) {
    const params = this.getParams()
    const model = this.getModel()
    const node = model.find(value)
    if (
      params.disabled ||
      params.readOnly ||
      node?.disabled ||
      !this.isValueSelectable(value, model)
    ) {
      return false
    }
    const current = params.getValue()
    if (params.multiple && params.cascade) {
      const before = getTreeSelectedValues(current, true)
      const next = toggleTreeChecked({
        model,
        value: before,
        itemValue: value,
        cascadeValue: params.cascadeValue,
        countDisabled: true,
      })
      if (!next || (params.disallowEmptySelection && next.length === 0)) {
        return true
      }
      params.commit(next, 'item-press', event, {
        item: value,
        changed: getTreeCascadeChanges(model, before, next, { countDisabled: true }),
      })
      return true
    }
    const result = getListboxValueAfterPress({
      multiple: params.multiple,
      value: current,
      itemValue: value,
      comparer: params.isItemEqualToValue,
    })
    if (
      params.multiple &&
      params.disallowEmptySelection &&
      Array.isArray(result?.value) &&
      result.value.length === 0
    ) {
      return true
    }
    if (result) {
      params.commit(result.value, 'item-press', event, { item: value })
    }
    if (!params.multiple) {
      this.internal = value
      params.onChoose?.(value, event, close)
    }
    return true
  }

  /** A press on an item (decisions 15, 16, 18 and 24). */
  onItemClick(value: unknown, results: boolean, rawEvent: any) {
    const event = toNativeEvent(rawEvent)
    if (this.handled.has(event)) {
      return
    }
    const params = this.getParams()
    const model = this.getModel()
    const node = results ? undefined : model.find(value)
    this.moveTo(value, 'pointer', event)
    if (node?.disabled) {
      return
    }
    if (node && isCascaderParent(node)) {
      if (this.needsLoad(node) && !this.isLoading(node.value)) {
        void this.load(node)
      }
      if (!params.multiple && this.isSelectable(node)) {
        this.choose(value, event, false)
      }
      return
    }
    this.choose(value, event, !params.multiple)
  }

  /** A press on an ItemIndicator: toggles its item with `multiple`. */
  onIndicatorClick(value: unknown, rawEvent: any) {
    const params = this.getParams()
    if (!params.multiple) {
      return
    }
    const event = toNativeEvent(rawEvent)
    this.handled.add(event)
    this.choose(value, event, false)
  }

  /** Focus landed on an item (a press, Tab): it becomes the highlight. */
  onItemFocus(value: unknown) {
    this.focusInside = true
    if (!this.isVirtual()) {
      this.moveTo(value, 'none', undefined)
    }
  }

  /** The columns lost focus to an element outside them. */
  onColumnsBlur(relatedTarget: EventTarget | null) {
    if (relatedTarget && !contains(this.columnsElement, relatedTarget as Element)) {
      this.focusInside = false
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keys
  // -------------------------------------------------------------------------------------------

  /** The keys of an item (roving focus). */
  onKeyDown = (event: CascaderKeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }
    this.handleKey(event, false, false)
  }

  /** The keys of the Input; Escape and Tab are the adapter's. Returns whether it acted. */
  onInputKeyDown(event: CascaderKeyboardEvent, hasQuery: boolean): boolean {
    if (event.key === 'Enter') {
      event.preventDefault()
    }
    return this.handleKey(event, true, hasQuery)
  }

  private handleKey(event: CascaderKeyboardEvent, inInput: boolean, hasQuery: boolean): boolean {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const value = snapshot.highlighted
    if (value == null) {
      return false
    }
    const nativeEvent = toNativeEvent(event)
    const results = snapshot.results != null
    const node = snapshot.model.find(value)
    const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
    if (!inInput && printable && (event.key !== ' ' || this.typeahead.isTyping)) {
      const column = this.getColumnOf(value)
      this.typeaheadItems = column
      this.typeaheadLabels.length = 0
      this.typeaheadLabels.push(...column.map((item) => this.getItemText(item, results)))
      this.typeaheadIndex = column.findIndex((item) => this.matches(item, value))
      this.typeahead.onKeyDown(event)
      event.preventDefault()
      return true
    }
    const isParent = !results && node != null && isCascaderParent(node)
    const action = getCascaderKeyAction(event.key, {
      direction: params.direction,
      level: results ? 1 : (node?.level ?? 1),
      isParent,
      selectable: this.isValueSelectable(value, snapshot.model),
      multiple: params.multiple,
      inInput,
      hasQuery,
    })
    if (!action) {
      return false
    }
    event.preventDefault()
    switch (action) {
      case 'in':
        if (node) {
          this.enter(node, nativeEvent)
        }
        return true
      case 'out':
        if (node?.parent) {
          this.moveTo(node.parent.value, 'keyboard', nativeEvent)
        }
        return true
      case 'select':
        this.choose(value, nativeEvent, true)
        return true
      default:
        this.move(value, action, nativeEvent)
        return true
    }
  }

  private move(value: unknown, move: ListboxMove, event: Event) {
    const column = this.getColumnOf(value)
    const from = column.findIndex((item) => this.matches(item, value))
    const target = getListboxTargetIndex({
      move,
      from,
      count: column.length,
      isDisabled: () => false,
      loop: this.getParams().loopFocus,
    })
    if (target != null) {
      this.moveTo(column[target], 'keyboard', event)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Hover (decision 23)
  // -------------------------------------------------------------------------------------------

  /** A pointer moved over an item: with `expandOnHover`, resting on it moves the highlight. */
  onItemPointerMove(value: unknown, rawEvent: any) {
    const params = this.getParams()
    const event = toNativeEvent(rawEvent) as PointerEvent
    if (!params.expandOnHover || (event.pointerType && event.pointerType !== 'mouse')) {
      return
    }
    const point = { x: event.clientX, y: event.clientY }
    const snapshot = this.getSnapshot()
    const node = snapshot.model.find(value)
    if (node && snapshot.path.includes(node)) {
      this.exitPoint = point
    }
    if (this.matches(value, snapshot.highlighted)) {
      this.hoverTimer.clear()
      this.hoverValue = undefined
      return
    }
    if (this.matches(value, this.hoverValue)) {
      return
    }
    let delay = params.expandDelay
    const open = node ? snapshot.path[node.level - 1] : undefined
    if (open && open !== node && this.exitPoint) {
      const owner = this.getElement(open.value)
      const columnId = owner?.getAttribute('aria-owns')
      const column = columnId ? ownerDocument(owner).getElementById(columnId) : null
      if (
        column &&
        isCascaderPointerHeadingTo(point, this.exitPoint, column.getBoundingClientRect())
      ) {
        delay += SAFE_TRIANGLE_DELAY
      }
    }
    this.hoverValue = value
    this.hoverTimer.start(delay, () => {
      this.hoverValue = undefined
      this.moveTo(value, 'pointer', event)
    })
  }

  /** The pointer left an item: a pending hover on it is dropped. */
  onItemPointerLeave(value: unknown) {
    if (this.matches(value, this.hoverValue)) {
      this.hoverTimer.clear()
      this.hoverValue = undefined
    }
  }

  // -------------------------------------------------------------------------------------------
  // Loading (decision 21)
  // -------------------------------------------------------------------------------------------

  private needsLoad(node: TreeNode) {
    return Boolean(this.getParams().loadChildren) && node.children === null && !node.disabled
  }

  private isLoading(value: unknown) {
    return this.loads.some((load) => this.matches(load.value, value))
  }

  private abortLoads(predicate: (value: unknown) => boolean) {
    const kept = this.loads.filter((load) => !predicate(load.value))
    if (kept.length === this.loads.length) {
      return
    }
    for (const load of this.loads) {
      if (!kept.includes(load)) {
        load.controller.abort()
      }
    }
    this.loads = kept
    this.notify()
  }

  private announce(announcement: Parameters<typeof getCascaderAnnouncement>[0]) {
    const params = this.getParams()
    this.status.announce(getCascaderAnnouncement(announcement, params.labels, params.locale))
  }

  private load(node: TreeNode): Promise<void> {
    const params = this.getParams()
    const value = node.value
    const controller = new AbortController()
    this.loads = [...this.loads, { value, controller }]
    this.loadErrors.delete(value)
    const name = node.label
    this.announce({ type: 'loading', name })
    this.notify()
    let result: unknown
    try {
      result = params.loadChildren!(value, { signal: controller.signal })
    } catch (error) {
      result = Promise.reject(error)
    }
    const settle = () => {
      this.loads = this.loads.filter((load) => load.controller !== controller)
    }
    return Promise.resolve(result).then(
      (children) => {
        if (controller.signal.aborted) {
          return
        }
        settle()
        const count = Array.isArray(children) ? children.length : 0
        if (count === 0) {
          this.emptied.add(value)
          this.announce({ type: 'empty', name })
        } else {
          this.announce({ type: 'loaded', name, count })
        }
        this.notify()
      },
      (error) => {
        if (controller.signal.aborted) {
          return
        }
        settle()
        this.loadErrors.add(value)
        if (this.matches(this.pendingEnter, value)) {
          this.pendingEnter = undefined
        }
        this.notify()
        this.getParams().onLoadChildrenError?.(value, error)
        this.announce({ type: 'loadError', name })
      },
    )
  }

  // -------------------------------------------------------------------------------------------
  // Form
  // -------------------------------------------------------------------------------------------

  /** Call after every render with the hidden input: watches its form's `reset`. */
  syncForm(input: HTMLInputElement | null) {
    const form = input?.form ?? null
    if (form === this.form) {
      return
    }
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  private handleReset = (event: Event) => {
    const params = this.getParams()
    const defaultValue = params.multiple
      ? (params.defaultValue ?? [])
      : (params.defaultValue ?? null)
    params.onReset?.(event)
    if (Object.is(params.getValue(), defaultValue)) {
      return
    }
    params.commit(defaultValue, 'form-reset', event, { item: undefined })
  }
}

function sameList(a: readonly unknown[], b: readonly unknown[]) {
  return a.length === b.length && a.every((entry, index) => Object.is(entry, b[index]))
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** The id of the column at `level` inside the tree `treeId`, which its parent item owns. */
export function getCascaderColumnId(treeId: string | undefined, level: number) {
  return treeId ? `${treeId}-column-${level}` : undefined
}

/** The keys that open the popup from the Trigger, and which end of the first column Up starts at. */
export function getCascaderTriggerOpenKey(key: string): 'first' | 'last' | null {
  if (key === 'ArrowUp') {
    return 'last'
  }
  return key === 'ArrowDown' || key === 'Enter' || key === ' ' ? 'first' : null
}

/** The event details of a value change, with the item and, under `cascade`, what changed. */
export function createCascaderChangeDetails(
  reason: CascaderCommitReason,
  event: Event,
  extra: CascaderValueChangeExtra,
) {
  const details = createChangeEventDetails(reason, event, undefined, { item: extra.item })
  if (extra.changed) {
    ;(details as any).changed = extra.changed
  }
  return details
}

// ---------------------------------------------------------------------------------------------
// Development warnings (decision 52)
// ---------------------------------------------------------------------------------------------

/** A part rendered outside `Cascader.Root`. */
export function warnCascaderPartOutsideRoot(part: string) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    `<Cascader.${part}> must be placed within <Cascader.Root>. ` +
      'It reads the value, the columns and the highlight of its Root, so outside one it renders nothing.',
  )
}

/** A `Cascader.Item` whose value is not among its column's items. */
export function checkCascaderItem(options: {
  value: unknown
  column: CascaderColumn | undefined
  isItemEqualToValue: ItemEqualityComparer
}) {
  if (process.env.NODE_ENV === 'production' || !options.column) {
    return
  }
  if (!isCascaderValueIn(options.column.items, options.value, options.isItemEqualToValue)) {
    warn(
      'A <Cascader.Item> has a `value` that is not among the items of its <Cascader.Column>. ' +
        'The cascader moves through its data, so the keys and the open path skip this item. ' +
        "Render the column's `items` and nothing else.",
    )
  }
}

/** `virtualized` without `onItemHighlighted`. */
export function checkCascaderProps(options: { virtualized: boolean; onItemHighlighted: unknown }) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.virtualized && !options.onItemHighlighted) {
    warn(
      '<Cascader.Root virtualized> needs `onItemHighlighted`. The keys can move to a row that is ' +
        'not mounted, and the app must scroll it in; pass `onItemHighlighted` and render the row ' +
        'it names.',
    )
  }
}

const NAME_WARNING =
  'An inline <Cascader.Columns> has no accessible name. Add a <Cascader.Label>, render it inside ' +
  '<Field.Root> with a <Field.Label>, or give it `aria-label`, so screen readers can announce it.'

/**
 * The development warning for inline columns without an accessible name. A label registers its id
 * after the first commit, so the warning waits a tick and is dropped if a name shows up.
 */
export class CascaderNameCheck {
  private timeout = new Timeout()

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

// ---------------------------------------------------------------------------------------------
// The primitive (BN-520)
// ---------------------------------------------------------------------------------------------

type CascaderFilterFn = (item: any, query: string, itemToString: (item: any) => string) => boolean

export type CascaderOptions = {
  value: unknown
  defaultValue?: unknown
  items: readonly unknown[] | undefined
  getItemChildren: ((item: any) => readonly unknown[] | null | undefined) | undefined
  multiple: boolean
  cascade: boolean
  cascadeValue: TreeCascadeValue
  disallowEmptySelection: boolean
  allowParentSelection: boolean
  isItemSelectable: ((item: any) => boolean) | undefined
  isItemDisabled: ((item: any) => boolean) | undefined
  itemToStringLabel: ((item: any) => string) | undefined
  itemToStringValue: ((item: any) => string) | undefined
  isItemEqualToValue: ItemEqualityComparer | undefined
  loadChildren: CascaderControllerParams['loadChildren']
  onLoadChildrenError: ((item: any, error: unknown) => void) | undefined
  highlightedValue: unknown
  onHighlightChange: ((value: any) => void) | undefined
  onItemHighlighted: ((value: any, details: CascaderHighlightDetails) => void) | undefined
  expandOnHover: boolean
  expandDelay: number
  loopFocus: boolean
  separator: string
  inputValue: string
  filter: CascaderFilterFn | null | undefined
  filteredItems: readonly unknown[] | undefined
  virtualized: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
  name: string | undefined
  form: string | undefined
  labels: Partial<CascaderLabels> | undefined
  open: boolean
  popover: PickerPopover | undefined
  direction: 'ltr' | 'rtl'
}

/** What an instance keeps across renders: the controller, its elements and the open request. */
export interface CascaderBox {
  controller: CascaderController | undefined
  view: () => { state: CascaderView; options: CascaderOptions }
  live: boolean
  bump: (() => void) | undefined
  commit: CascaderControllerParams['commit'] | undefined
  choose: ((event: Event, close: boolean) => void) | undefined
  reset: ((event: Event) => void) | undefined
  /** The registries of the columns' Virtualizers, by column level. */
  columns: VirtualizerRegistryGroup
  defaultValue: unknown
  trigger: HTMLElement | null
  /** Where the highlight starts when the popup opens (Up on the Trigger: the last item). */
  openFallback: 'first' | 'last'
  nameCheck: CascaderNameCheck | undefined
  triggerView: CascaderTriggerView | undefined
  filter: { given: unknown; fn: CascaderFilterFn | null } | undefined
  labels: { given: unknown; merged: CascaderLabels } | undefined
}

/** The state as the attributes read it. */
export interface CascaderView {
  readonly value: unknown
  readonly inputValue: string
  readonly field: FieldState
  /** Raised each time the controller's state changes. */
  readonly revision: number
  /** Whether a Cascader.Input is bound: the focus stays in it. */
  readonly hasInput: boolean
  /** Whether an enabled Virtualizer is registered with a column. */
  readonly hostActive: boolean
  /** The id of Cascader.Columns. */
  readonly treeId: string | undefined
  /** The id of Cascader.Label. */
  readonly labelId: string | undefined
  /** The id of Cascader.Value. */
  readonly valueId: string | undefined
  /** The Field label's id. */
  readonly fieldLabelId: string | undefined
  /** The Field description's id. */
  readonly describedBy: string | undefined
  readonly box: CascaderBox
}

export interface CascaderApi {
  readonly controller: CascaderController
  /** The registries of the columns' Virtualizers, which a renderer's columns share by level. */
  readonly columns: VirtualizerRegistryGroup
  /**
   * The Popover's `onOpenChange`: cancels an opening while disabled, else calls `notify` (the
   * author's handler) and, unless canceled, starts the highlight over or closes the columns.
   */
  openChange(
    open: boolean,
    details: { reason: string; event: Event; isCanceled: boolean; cancel(): void },
    notify?: ((open: boolean, details: any) => void) | undefined,
  ): void
  setTrigger(element: HTMLElement | null): void
  /** A key on the Trigger: Down, Enter and Space open it at the first item, Up at the last. */
  triggerKeyDown(event: KeyboardEvent, disabled?: boolean | undefined): void
  triggerFocus(): void
  triggerBlur(event: FocusEvent): void
  /** A key in the Popup, after the author's handlers: Tab closes it. */
  popupKeyDown(event: KeyboardEvent): void
  /** The value is emptied (Cascader.Clear). */
  clear(event: Event): void
  /** A press on Cascader.Label: focuses the Trigger, else the highlighted item. */
  focusControl(): void
  setLabelId(id: string | undefined): void
  setNames(labelledBy: string | undefined, describedBy: string | undefined): void
  /** Call after each commit: loads, enters, focuses and scrolls what the highlight asks for. */
  sync(): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

interface CascaderInternalApi {
  setInputValue(next: string, event: Event, reason: 'input-change' | 'input-clear'): boolean
  setInput(element: HTMLInputElement | null): void
  setTreeId(id: string | undefined): void
  setValueId(id: string | undefined): void
}

/** The column and item an item part renders, which the renderer hands to the parts inside. */
export interface CascaderItemRow {
  value: unknown
  column: CascaderColumn | undefined
}

const NO_VALUES: readonly unknown[] = []
const cascaderFlag = (value: unknown) => (value ? '' : undefined)
const comparerOf = (options: CascaderOptions) => options.isItemEqualToValue ?? defaultItemEquality
const cascadeOf = (options: CascaderOptions) => Boolean(options.cascade && options.multiple)
const cascaderApiOf = (part: { api: unknown }) => part.api as CascaderApi
const internalOf = (part: { api: unknown }) => part.api as unknown as CascaderInternalApi

/** The value as the parts read it: `null`, or an empty list when multiple, while unset. */
export const cascaderValueOf = (state: CascaderView, options: CascaderOptions) =>
  state.value ?? (options.multiple ? NO_VALUES : null)
/** Whether the cascader, or its Field, is disabled. */
export const isCascaderDisabled = (state: CascaderView, options: CascaderOptions) =>
  Boolean(state.field.disabled || options.disabled)
const isClearDisabled = (state: CascaderView, options: CascaderOptions) =>
  isCascaderDisabled(state, options) || options.readOnly
const labelledByOf = (state: CascaderView) => state.labelId ?? state.fieldLabelId

function filterOf(box: CascaderBox, given: CascaderFilterFn | null | undefined) {
  if (!box.filter || box.filter.given !== given) {
    box.filter = { given, fn: given === null ? null : (given ?? getFilter().contains) }
  }
  return box.filter.fn
}

function labelsOf(box: CascaderBox, given: Partial<CascaderLabels> | undefined) {
  if (!box.labels || box.labels.given !== given) {
    box.labels = { given, merged: getCascaderLabels(given) }
  }
  return box.labels.merged
}

/** Whether the Input's query shows the results. */
export const isCascaderViewFiltering = (state: CascaderView, options: CascaderOptions) =>
  isCascaderFiltering({
    hasInput: state.hasInput,
    query: state.inputValue,
    filter: options.filter,
    filteredItems: options.filteredItems,
  })

function cascaderParamsOf(box: CascaderBox): CascaderControllerParams {
  const { state, options } = box.view()
  const { onItemHighlighted } = options
  return {
    items: options.items ?? NO_VALUES,
    getItemChildren: options.getItemChildren,
    isItemDisabled: options.isItemDisabled,
    isItemSelectable: options.isItemSelectable,
    itemToStringLabel: options.itemToStringLabel,
    isItemEqualToValue: comparerOf(options),
    multiple: options.multiple,
    cascade: cascadeOf(options),
    cascadeValue: options.cascadeValue,
    disallowEmptySelection: options.disallowEmptySelection,
    allowParentSelection: options.allowParentSelection,
    disabled: isCascaderDisabled(state, options),
    readOnly: options.readOnly,
    loopFocus: options.loopFocus,
    direction: options.direction,
    separator: options.separator,
    virtualized: options.virtualized || state.hostActive,
    expandOnHover: options.expandOnHover,
    expandDelay: options.expandDelay,
    labels: labelsOf(box, options.labels),
    defaultValue: box.defaultValue,
    loadChildren: options.loadChildren,
    onLoadChildrenError: options.onLoadChildrenError,
    highlightedValue: options.highlightedValue,
    onHighlightChange: options.onHighlightChange,
    onItemHighlighted: state.hostActive
      ? (item, details) => {
          const registry = box.columns.get(details.level)
          if (registry?.isActive() && details.index !== -1) {
            registry.get()?.scrollToIndex(details.index)
          }
          onItemHighlighted?.(item, details)
        }
      : onItemHighlighted,
    focusMode: state.hasInput ? 'virtual' : 'roving',
    filtering: isCascaderViewFiltering(state, options),
    query: state.inputValue,
    filter: filterOf(box, options.filter),
    filteredItems: options.filteredItems,
    getValue: () => {
      const current = box.view()
      return cascaderValueOf(current.state, current.options)
    },
    commit: (next, reason, event, extra) => box.commit?.(next, reason, event, extra),
    onChoose: (_, event, close) => box.choose?.(event, close),
    onReset: (event) => box.reset?.(event),
    onStateChange: () => box.bump?.(),
  }
}

/**
 * The instance's controller, made with its state so the server renders its first state too. Reads
 * what the controller's answers depend on, so a part re-renders when one changes.
 */
export function cascaderControllerOf(state: CascaderView, options: CascaderOptions) {
  void [state.revision, state.value, state.inputValue, state.hasInput, state.hostActive]
  void [state.field.disabled, options.multiple, options.cascade, options.cascadeValue]
  void [options.items, options.getItemChildren, options.isItemDisabled, options.isItemSelectable]
  void [options.disabled, options.readOnly, options.isItemEqualToValue, options.itemToStringLabel]
  void [options.filter, options.filteredItems, options.allowParentSelection, options.separator]
  void [options.highlightedValue, options.virtualized]
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new CascaderController(() => cascaderParamsOf(box))
  return box.controller
}

/** The columns Cascader.Columns renders: the open path, or the search results. */
export const cascaderColumnsOf = (state: unknown, options: unknown) =>
  cascaderControllerOf(state as CascaderView, options as CascaderOptions).getColumns()

/** Whether no value is selected, so Cascader.Value shows its placeholder. */
export const isCascaderEmpty = (state: unknown, options: unknown) =>
  getTreeSelectedValues(
    cascaderValueOf(state as CascaderView, options as CascaderOptions),
    (options as CascaderOptions).multiple,
  ).length === 0

/** The text of the value, as Cascader.Value shows it without children: each path, joined. */
export function cascaderValueText(state: unknown, options: unknown): string {
  const view = state as CascaderView
  const opts = options as CascaderOptions
  return cascaderControllerOf(view, opts).getValueText(cascaderValueOf(view, opts))
}

/** The paths of the selected values (one array per value, root first), for Cascader.Value's function. */
export function cascaderPathsOf(state: unknown, options: unknown): unknown[][] {
  const view = state as CascaderView
  const opts = options as CascaderOptions
  return cascaderControllerOf(view, opts).getPaths(
    getTreeSelectedValues(cascaderValueOf(view, opts), opts.multiple),
  )
}

const NO_ROW: CascaderItemRow = { value: undefined, column: undefined }

function rowInfoOf(
  state: CascaderView,
  options: CascaderOptions,
  row: CascaderItemRow | undefined,
) {
  const current = row ?? NO_ROW
  return cascaderControllerOf(state, options).getItemInfo(current.value, current.column)
}

/** The state of an item, as the Item and the parts inside it read it. */
export function getCascaderRowState(
  state: CascaderView,
  options: CascaderOptions,
  row: CascaderItemRow | undefined,
) {
  const info = rowInfoOf(state, options, row)
  const cascade = cascadeOf(options)
  return {
    expanded: info.expanded,
    selected: !cascade && info.selected,
    checked: cascade && info.checked === 'checked',
    indeterminate: cascade && info.checked === 'mixed',
    disabled: info.disabled,
    highlighted: info.highlighted,
    loading: info.loading,
    loadError: info.loadError,
    leaf: !info.isParent,
    level: info.level,
    selectable: info.selectable,
  }
}

interface CascaderTriggerView {
  readonly open: boolean
  readonly treeId: string | undefined
  readonly labelledBy: string | undefined
  readonly describedBy: string | undefined
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly placeholder: boolean
  readonly field: FieldState
}

/** What the Trigger reads: the same object while it holds, so a renderer can select it. */
export function cascaderTriggerView(state: unknown, options: unknown): CascaderTriggerView {
  const view = state as CascaderView
  const opts = options as CascaderOptions
  const next: CascaderTriggerView = {
    open: opts.open,
    treeId: view.treeId,
    labelledBy: [labelledByOf(view), view.valueId].filter(Boolean).join(' ') || undefined,
    describedBy: view.describedBy,
    disabled: isCascaderDisabled(view, opts),
    readOnly: opts.readOnly,
    required: opts.required,
    placeholder: isCascaderEmpty(view, opts),
    field: view.field,
  }
  const last = view.box.triggerView
  if (
    last &&
    (Object.keys(next) as (keyof CascaderTriggerView)[]).every((key) => last[key] === next[key])
  ) {
    return last
  }
  view.box.triggerView = next
  return next
}

/**
 * The Popover Trigger's extra props: a `combobox` whose popup is the tree, named by the Label (or
 * the Field label) and the Value, described by the Field description, with the Field's data
 * attributes, and disabled with the cascader or its own `disabled`.
 */
export function getCascaderTriggerAttrs(
  instance: AnyInstance,
  props: { disabled?: boolean | undefined },
): Record<string, unknown> {
  const trigger = cascaderTriggerView(instance.state, instance.options)
  const disabled = trigger.disabled || Boolean(props.disabled)
  const { field } = trigger
  return {
    ...getTreeSelectTriggerAriaProps({ ...trigger, disabled }),
    'aria-describedby': trigger.describedBy,
    'aria-invalid':
      field.valid === false && !field.disabled && !trigger.disabled ? true : undefined,
    'data-placeholder': cascaderFlag(trigger.placeholder),
    'data-readonly': cascaderFlag(trigger.readOnly),
    'data-required': cascaderFlag(trigger.required),
    'data-touched': cascaderFlag(field.touched),
    'data-dirty': cascaderFlag(field.dirty),
    'data-filled': cascaderFlag(field.filled),
    'data-focused': cascaderFlag(field.focused),
    'data-valid': field.valid === true ? '' : undefined,
    'data-invalid': field.valid === false ? '' : undefined,
    disabled,
  }
}

/** The Popover Popup's first focus: the Input, else the highlighted item. */
export function getCascaderPopupAttrs(
  instance: AnyInstance,
  props: { initialFocus?: unknown },
): Record<string, unknown> {
  return {
    initialFocus:
      props.initialFocus === undefined
        ? () => {
            const view = instance.state as unknown as CascaderView
            const controller = cascaderControllerOf(
              view,
              instance.options as unknown as CascaderOptions,
            )
            return controller.getInputElement() ?? controller.getHighlightedElement() ?? false
          }
        : props.initialFocus,
  }
}

/** The arrow Cascader.Icon shows without children. */
export const CASCADER_ICON = '▼'
/** The arrow Cascader.ItemIcon shows without children. */
export const CASCADER_ITEM_ICON = '›'

function cascaderFieldKind(instance: AnyInstance): GroupFieldKind {
  const state = () => instance.state as unknown as CascaderView
  const options = () => instance.options as unknown as CascaderOptions
  return {
    value: () => cascaderValueOf(state(), options()),
    registration: (_, __, disabled) => ({ enabled: !disabled, name: options().name }),
    formValue: (value) =>
      getTreeHiddenInputs({
        value: cascadeOf(options())
          ? cascaderControllerOf(state(), options()).getFormValue()
          : value,
        multiple: options().multiple,
        name: undefined,
        id: undefined,
        required: options().required,
        itemToStringValue: options().itemToStringValue,
      }).fieldValue,
    filled: (value) => isTreeFilled(value, options().multiple),
    dirty: (value, initialValue) => isTreeDirty(value, initialValue, comparerOf(options())),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? options().name,
    control: () => state().box.trigger ?? state().box.controller?.getHighlightedElement() ?? null,
  }
}

/**
 * The cascader's side of its Field (`GroupFieldLink`): the Trigger (inline, the highlighted item)
 * is the Field's control, registered under the cascader's id with the value its hidden inputs
 * submit; the Field label names the Trigger and the columns, the Field description describes the
 * Trigger.
 */
export class CascaderFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, cascaderFieldKind(instance))
  }

  override write(input: GroupFieldInput) {
    super.write(input)
    ;(this.instance.api as unknown as CascaderApi).setNames(
      input.labelable.labelId,
      input.labelable.getDescriptionProps({})['aria-describedby'],
    )
  }
}

const cascaderOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown, 'item-press' | 'clear-press' | 'form-reset'>({
    controlled: true,
    reasons: [REASONS.itemPress, REASONS.clearPress, REASONS.formReset],
    doc: 'The selected item, or items with `multiple`.',
  }),
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({ doc: 'The items of the first column.' }),
  getItemChildren:
    /* @__PURE__ */ opt.callback<(item: any) => readonly unknown[] | null | undefined>(),
  multiple: /* @__PURE__ */ opt.boolean({ default: false }),
  cascade: /* @__PURE__ */ opt.boolean({ default: false }),
  cascadeValue: /* @__PURE__ */ opt.enum(['all', 'parents', 'leaves'] as const, {
    default: 'all' as TreeCascadeValue,
  }),
  disallowEmptySelection: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  allowParentSelection: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  isItemSelectable: /* @__PURE__ */ opt.callback<(item: any) => boolean>(),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any) => boolean>(),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>(),
  loadChildren:
    /* @__PURE__ */ opt.callback<NonNullable<CascaderControllerParams['loadChildren']>>(),
  onLoadChildrenError: /* @__PURE__ */ opt.callback<(item: any, error: unknown) => void>(),
  highlightedValue: /* @__PURE__ */ opt.value<unknown>(),
  onHighlightChange: /* @__PURE__ */ opt.callback<(value: any) => void>(),
  onItemHighlighted:
    /* @__PURE__ */ opt.callback<(value: any, details: CascaderHighlightDetails) => void>(),
  expandOnHover: /* @__PURE__ */ opt.boolean({ default: false }),
  expandDelay: /* @__PURE__ */ opt.number({ default: 100 }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: false }),
  separator: /* @__PURE__ */ opt.string({ default: ' / ' }),
  inputValue: /* @__PURE__ */ opt.value<string, 'input-change' | 'input-clear'>({
    controlled: true,
    default: '',
    reasons: [REASONS.inputChange, REASONS.inputClear],
    doc: 'The text of `Cascader.Input`.',
  }),
  filter: /* @__PURE__ */ opt.value<CascaderFilterFn | null | undefined>({
    doc: 'Whether an item matches the query; `null` leaves filtering to the app.',
  }),
  filteredItems: /* @__PURE__ */ opt.value<readonly unknown[]>(),
  virtualized: /* @__PURE__ */ opt.boolean({ default: false }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  name: /* @__PURE__ */ opt.string(),
  form: /* @__PURE__ */ opt.string(),
  labels: /* @__PURE__ */ opt.value<Partial<CascaderLabels> | undefined>(),
  /** The Popover's open state. */
  open: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
  /** The Popover around the cascader. */
  popover: /* @__PURE__ */ opt.value<PickerPopover | undefined>({ internal: true }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

const cascaderState = (options: { defaultValue?: unknown }) => ({
  revision: 0,
  hasInput: false,
  hostActive: false,
  treeId: undefined as string | undefined,
  labelId: undefined as string | undefined,
  valueId: undefined as string | undefined,
  fieldLabelId: undefined as string | undefined,
  describedBy: undefined as string | undefined,
  box: {
    controller: undefined,
    view: undefined as never,
    live: false,
    bump: undefined,
    commit: undefined,
    choose: undefined,
    reset: undefined,
    columns: createVirtualizerRegistryGroup(),
    defaultValue: options.defaultValue,
    trigger: null,
    openFallback: 'first',
    nameCheck: undefined,
    triggerView: undefined,
    filter: undefined,
    labels: undefined,
  } as CascaderBox,
})

const cascaderApis = new WeakMap<object, Omit<CascaderApi, 'fieldScope'>>()

function touchField(instance: AnyInstance) {
  ;((instance.api as unknown as CascaderApi).fieldScope() as FieldLike | undefined)?.setTouched(
    true,
  )
}

const cascaderApi = (context: Context<any, any>): Omit<CascaderApi, 'fieldScope'> => {
  const { instance } = context
  let api = cascaderApis.get(instance)
  if (api) return api
  const state = () => context.state as CascaderView
  const options = () => context.options as CascaderOptions
  const box = state().box
  box.view = () => ({ state: state(), options: options() })
  box.live = true
  box.bump = () => context.set('revision' as never, (state().revision + 1) as never)
  const change = context.change as (key: string, value: unknown, init: object) => boolean
  const setOpen = (open: boolean, reason: string, event: Event, trigger?: Element | null) =>
    options().popover?.setOpen(
      open,
      createChangeEventDetails(reason as never, event, trigger ?? undefined),
    )
  const setInputValue = (next: string, event: Event, reason: 'input-change' | 'input-clear') =>
    change('inputValue', next, { reason, event, shared: createChangeEventDetails(reason, event) })
  box.commit = (next, reason, event, extra) => {
    const details = createCascaderChangeDetails(reason, event, extra)
    change('value', next, { reason, event, shared: details })
  }
  box.choose = (event, close) => {
    if (!close) return
    if (options().open) {
      setOpen(false, REASONS.itemPress, event)
    } else if (state().inputValue !== '') {
      setInputValue('', event, REASONS.inputClear)
    }
  }
  box.reset = (event) => {
    if (options().open) setOpen(false, REASONS.none, event)
  }
  const controller = cascaderControllerOf(state(), options())
  context.own(() => {
    controller.syncForm(null)
    controller.dispose()
    box.nameCheck?.dispose()
  })
  const syncHost = () => context.set('hostActive' as never, box.columns.isActive() as never)
  context.own(box.columns.subscribe(syncHost))
  if (box.columns.isActive()) syncHost()
  let checked: unknown[] = []
  const check = () => {
    const current = options()
    const virtualized = current.virtualized && !state().hostActive
    if (checked[0] === virtualized && checked[1] === current.onItemHighlighted) return
    checked = [virtualized, current.onItemHighlighted]
    checkCascaderProps({ virtualized, onItemHighlighted: current.onItemHighlighted })
  }
  api = {
    controller,
    columns: box.columns,
    openChange(open, details, notify) {
      if (open && isCascaderDisabled(state(), options())) {
        details.cancel()
        return
      }
      notify?.(open, details)
      if (details.isCanceled) return
      if (open) {
        controller.onOpen(box.openFallback)
        box.openFallback = 'first'
        return
      }
      controller.onClose()
      touchField(instance)
      if (state().inputValue !== '') setInputValue('', details.event, REASONS.inputClear)
    },
    setTrigger(element) {
      box.trigger = element
    },
    triggerKeyDown(event, disabled) {
      const fallback = getCascaderTriggerOpenKey(event.key)
      if (options().open || isCascaderDisabled(state(), options()) || disabled || !fallback) return
      event.preventDefault()
      box.openFallback = fallback
      setOpen(true, REASONS.listNavigation, event, box.trigger)
    },
    triggerFocus() {
      if (isCascaderDisabled(state(), options())) return
      ;((instance.api as unknown as CascaderApi).fieldScope() as FieldLike | undefined)?.setFocused(
        true,
      )
    },
    triggerBlur(event) {
      const popup = options().popover?.getPopup() ?? null
      const related = event.relatedTarget as Element | null
      if (popup && contains(popup.parentElement ?? popup, related)) return
      const field = (instance.api as unknown as CascaderApi).fieldScope() as FieldLike | undefined
      field?.setTouched(true)
      field?.setFocused(false)
      if (field?.validationMode === 'onBlur') {
        void field.validation.commit(cascaderValueOf(state(), options()))
      }
    },
    popupKeyDown(event) {
      if (!event.defaultPrevented && event.key === 'Tab') setOpen(false, REASONS.focusOut, event)
    },
    clear(event) {
      if (isClearDisabled(state(), options())) return
      const details = createChangeEventDetails(REASONS.clearPress, event)
      change('value', options().multiple ? [] : null, {
        reason: REASONS.clearPress,
        event,
        shared: details,
      })
    },
    focusControl() {
      if (box.trigger) {
        box.trigger.focus({ focusVisible: true } as FocusOptions)
      } else {
        controller.focusHighlighted()
      }
    },
    setLabelId(id) {
      context.set('labelId' as never, id as never)
    },
    setNames(labelledBy, describedBy) {
      context.set('fieldLabelId' as never, labelledBy as never)
      context.set('describedBy' as never, describedBy as never)
    },
    sync() {
      check()
      controller.sync()
    },
  }
  const internal: CascaderInternalApi = {
    setInputValue,
    setInput(element) {
      controller.setInputElement(element)
      context.set('hasInput' as never, (element !== null) as never)
    },
    setTreeId: (id) => context.set('treeId' as never, id as never),
    setValueId: (id) => context.set('valueId' as never, id as never),
  }
  Object.assign(api, internal)
  cascaderApis.set(instance, api)
  return api
}

const CASCADER_STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

type V = CascaderView
type O = CascaderOptions
type RowProps = { row?: CascaderItemRow | undefined }
type ColumnProps = { column?: CascaderColumn | undefined; treeId?: string | undefined }
type ItemProps = {
  key?: unknown
  value?: unknown
  index?: number | undefined
  id?: string | undefined
  column?: CascaderColumn | undefined
  treeId?: string | undefined
}
type ColumnsProps = {
  id?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  inPopup?: boolean | undefined
}

const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })
const rowProp = () => /* @__PURE__ */ opt.value<CascaderItemRow | undefined>({ internal: true })
const itemRowOf = (props: ItemProps): CascaderItemRow => ({
  value: props.value,
  column: props.column,
})
const itemInfoOf = (state: V, options: O, props: ItemProps) =>
  rowInfoOf(state, options, itemRowOf(props))
const ariaBool = (value: unknown) => (value ? 'true' : undefined)

/** The Field's data attributes, and `data-disabled` from the cascader or its Field. */
const fieldAttrs = (disabled: (state: V, options: O) => boolean) => ({
  'data-disabled': (state: V, options: O) => cascaderFlag(disabled(state, options)),
  'data-readonly': (_: V, options: O) => cascaderFlag(options.readOnly),
  'data-required': (_: V, options: O) => cascaderFlag(options.required),
})

const cascaderSlots = (slot: any) => ({
  trigger: slot({ present: () => false }),
  // Cascader.Label: its id is the renderer's label's; a press focuses the Trigger, else the
  // highlighted item.
  label: slot({
    attrs: {
      'data-disabled': (state: V) => cascaderFlag(state.field.disabled),
    },
    on: {
      click: (event: MouseEvent, part: PartContext) => {
        if (closest(getTarget(event) as Element | null, 'button,input,select,textarea')) return
        // Prevent text selection when double clicking label.
        if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
        cascaderApiOf(part).focusControl()
      },
      pointerdown: (event: Event) => event.preventDefault(),
    },
    state: (state: V) => ({
      disabled: state.field.disabled,
      touched: state.field.touched,
      dirty: state.field.dirty,
      valid: state.field.valid,
      filled: state.field.filled,
      focused: state.field.focused,
    }),
  }),
  value: slot({
    props: {
      placeholder: /* @__PURE__ */ opt.value<unknown>({
        doc: 'What to show while nothing is selected.',
      }),
      id: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      id: (_: V, __: O, props: { id?: string }) => props.id,
      ...fieldAttrs(isCascaderDisabled),
      'data-placeholder': (state: V, options: O) => cascaderFlag(isCascaderEmpty(state, options)),
    },
    bind: (_: Element, part: PartContext) => {
      const sync = () => internalOf(part).setValueId((part.props as { id?: string }).id)
      sync()
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        internalOf(part).setValueId(undefined)
      }
    },
    state: (state: V, options: O) => ({
      disabled: isCascaderDisabled(state, options),
      touched: state.field.touched,
      dirty: state.field.dirty,
      valid: state.field.valid,
      filled: state.field.filled,
      focused: state.field.focused,
      readOnly: options.readOnly,
      required: options.required,
      placeholder: isCascaderEmpty(state, options),
    }),
  }),
  icon: slot({
    attrs: {
      'aria-hidden': 'true',
      'data-popup-open': (_: V, options: O) => cascaderFlag(options.open),
      'data-disabled': (state: V, options: O) => cascaderFlag(isCascaderDisabled(state, options)),
    },
    state: (state: V, options: O) => ({
      open: options.open,
      disabled: isCascaderDisabled(state, options),
    }),
  }),
  clear: slot({
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
      /** Whether the author gave it content, which names it. */
      hasChildren: /* @__PURE__ */ opt.boolean({ internal: true }),
    },
    present: (state: V, options: O) => !isCascaderEmpty(state, options),
    attrs: {
      'aria-label': (_: V, __: O, props: { hasChildren?: boolean }) =>
        props.hasChildren ? undefined : 'Clear',
      'data-disabled': (state: V, options: O) => cascaderFlag(isClearDisabled(state, options)),
    },
    press: (part: PartContext, event: Event) => cascaderApiOf(part).clear(event),
    state: (state: V, options: O) => ({ disabled: isClearDisabled(state, options) }),
  }),
  input: slot({
    props: {
      /** Whether it is inside Cascader.Popup (it points into the columns only while open). */
      inPopup: /* @__PURE__ */ opt.boolean({ internal: true }),
    },
    attrs: {
      type: 'text',
      value: (state: V) => state.inputValue,
      'aria-autocomplete': 'list',
      'aria-controls': (state: V, options: O, props: ColumnsProps) =>
        options.open || !props.inPopup ? state.treeId : undefined,
      'aria-activedescendant': (state: V, options: O, props: ColumnsProps) =>
        options.open || !props.inPopup
          ? cascaderControllerOf(state, options).getActiveId()
          : undefined,
      autocomplete: 'off',
      spellcheck: 'false',
      autocorrect: 'off',
      autocapitalize: 'none',
      disabled: (state: V, options: O) => cascaderFlag(isCascaderDisabled(state, options)),
      'data-disabled': (state: V, options: O) => cascaderFlag(isCascaderDisabled(state, options)),
      'data-popup-open': (_: V, options: O) => cascaderFlag(options.open),
    },
    on: {
      input: (event: Event, part: PartContext) =>
        internalOf(part).setInputValue(
          (part.el as HTMLInputElement).value,
          event,
          REASONS.inputChange,
        ),
      keydown: (event: KeyboardEvent, part: PartContext) => {
        const input = part.el as HTMLInputElement
        const state = part.state as V
        const options = part.options as O
        if (event.key === 'Escape') {
          if (input.value !== '') {
            event.preventDefault()
            event.stopPropagation()
            internalOf(part).setInputValue('', event, REASONS.inputClear)
          }
          return
        }
        const active = options.open || !(part.props as ColumnsProps).inPopup
        if (event.key === 'Tab' || !active) return
        cascaderControllerOf(state, options).onInputKeyDown(event as never, input.value !== '')
      },
    },
    bind: (el: Element, part: PartContext) => {
      internalOf(part).setInput(el as HTMLInputElement)
      return () => internalOf(part).setInput(null)
    },
    state: (state: V, options: O) => ({
      disabled: isCascaderDisabled(state, options),
      open: options.open,
    }),
  }),
  // Cascader.Columns: the tree. Its id is the renderer's (the author's, else generated), and the
  // renderer hands it to the columns and items inside as `treeId`.
  columns: slot({
    props: {
      id: /* @__PURE__ */ opt.string({ internal: true }),
      'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      inPopup: /* @__PURE__ */ opt.boolean({ internal: true }),
    },
    attrs: {
      id: (_: V, __: O, props: ColumnsProps) => props.id,
      role: 'tree',
      'aria-multiselectable': (_: V, options: O) => ariaBool(options.multiple),
      'aria-label': (_: V, __: O, props: ColumnsProps) => props['aria-label'],
      'aria-labelledby': (state: V, _: O, props: ColumnsProps) =>
        props['aria-labelledby'] ?? (props['aria-label'] != null ? undefined : labelledByOf(state)),
      'aria-busy': (state: V, options: O) =>
        ariaBool(cascaderControllerOf(state, options).isBusy()),
      'data-disabled': (state: V, options: O) => cascaderFlag(isCascaderDisabled(state, options)),
      'data-multiple': (_: V, options: O) => cascaderFlag(options.multiple),
      'data-filtering': (state: V, options: O) =>
        cascaderFlag(isCascaderViewFiltering(state, options)),
      'data-empty': (state: V, options: O) =>
        cascaderFlag(cascaderControllerOf(state, options).isEmpty()),
    },
    on: {
      keydown: (event: KeyboardEvent, part: PartContext) => {
        if ((part.state as V).hasInput) return
        cascaderApiOf(part).controller.onKeyDown(eventAt(event, part.el) as never)
      },
      focusout: (event: FocusEvent, part: PartContext) =>
        cascaderApiOf(part).controller.onColumnsBlur(event.relatedTarget),
    },
    bind: (el: Element, part: PartContext) => {
      const api = cascaderApiOf(part)
      const { box } = part.state as V
      const sync = () => {
        const props = part.props as ColumnsProps
        internalOf(part).setTreeId(props.id)
        if (!props.inPopup) {
          box.nameCheck ??= new CascaderNameCheck()
          box.nameCheck.check(
            props['aria-labelledby'] ?? props['aria-label'] ?? labelledByOf(part.state as V),
          )
        }
      }
      sync()
      api.controller.setColumnsElement(el as HTMLElement)
      // After the parts bound in the same commit: the status region after the columns too.
      queueMicrotask(() => api.controller.sync())
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        api.controller.setColumnsElement(null)
        internalOf(part).setTreeId(undefined)
      }
    },
    state: (state: V, options: O) => ({
      disabled: isCascaderDisabled(state, options),
      multiple: options.multiple,
      filtering: isCascaderViewFiltering(state, options),
      empty: cascaderControllerOf(state, options).isEmpty(),
    }),
  }),
  // The status region, rendered after Cascader.Columns.
  columnsStatus: slot({
    attrs: CASCADER_STATUS_ATTRS,
    bind: (el: Element, part: PartContext) => {
      const { controller } = cascaderApiOf(part)
      controller.setStatusElement(el as HTMLElement)
      return () => controller.setStatusElement(null)
    },
  }),
  column: slot({
    props: {
      key: keyProp(),
      column: /* @__PURE__ */ opt.value<CascaderColumn>({
        doc: 'The column to render, as `Cascader.Columns` hands it over.',
      }),
      /** The id of Cascader.Columns, from the renderer. */
      treeId: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      role: (_: V, __: O, props: ColumnProps) =>
        props.column && (props.column.level === 1 || props.column.results) ? 'none' : 'group',
      id: (_: V, __: O, props: ColumnProps) =>
        props.column && !(props.column.level === 1 || props.column.results)
          ? getCascaderColumnId(props.treeId, props.column.level)
          : undefined,
      'data-level': (_: V, __: O, props: ColumnProps) => String(props.column?.level ?? 1),
      'data-results': (_: V, __: O, props: ColumnProps) => cascaderFlag(props.column?.results),
      'data-loading': (_: V, __: O, props: ColumnProps) => cascaderFlag(props.column?.loading),
      'data-empty': (_: V, __: O, props: ColumnProps) =>
        cascaderFlag(props.column && props.column.items.length === 0),
    },
    state: (_: V, __: O, props: ColumnProps) => ({
      level: props.column?.level ?? 1,
      results: Boolean(props.column?.results),
      loading: Boolean(props.column?.loading),
      empty: !props.column || props.column.items.length === 0,
    }),
  }),
  item: slot({
    props: {
      key: keyProp(),
      value: /* @__PURE__ */ opt.value<unknown>({ doc: "The item, one of its column's `items`." }),
      index: /* @__PURE__ */ opt.number({
        doc: "The item's index in its column, when the column renders only some of its items.",
      }),
      /** The item's id: the author's, else the renderer's. */
      id: /* @__PURE__ */ opt.string({ internal: true }),
      /** The column the item is in, from the renderer. */
      column: /* @__PURE__ */ opt.value<CascaderColumn | undefined>({ internal: true }),
      /** The id of Cascader.Columns, from the renderer. */
      treeId: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      id: (_: V, __: O, props: ItemProps) => props.id,
      role: 'treeitem',
      'aria-level': (state: V, options: O, props: ItemProps) =>
        String(itemInfoOf(state, options, props).level),
      'aria-posinset': (state: V, options: O, props: ItemProps) =>
        String(itemInfoOf(state, options, props).posinset),
      'aria-setsize': (state: V, options: O, props: ItemProps) =>
        String(itemInfoOf(state, options, props).setsize),
      'aria-expanded': (state: V, options: O, props: ItemProps) => {
        const info = itemInfoOf(state, options, props)
        return info.isParent ? String(info.expanded) : undefined
      },
      'aria-selected': (state: V, options: O, props: ItemProps) => {
        const info = itemInfoOf(state, options, props)
        return info.selectable && !cascadeOf(options) ? String(info.selected) : undefined
      },
      'aria-checked': (state: V, options: O, props: ItemProps) => {
        const info = itemInfoOf(state, options, props)
        if (!info.selectable || !cascadeOf(options)) return undefined
        return info.checked === 'mixed' ? 'mixed' : String(info.checked === 'checked')
      },
      'aria-disabled': (state: V, options: O, props: ItemProps) =>
        ariaBool(itemInfoOf(state, options, props).disabled),
      'aria-busy': (state: V, options: O, props: ItemProps) =>
        ariaBool(itemInfoOf(state, options, props).loading),
      'aria-owns': (state: V, options: O, props: ItemProps) => {
        const info = itemInfoOf(state, options, props)
        return info.expanded ? getCascaderColumnId(props.treeId, info.level + 1) : undefined
      },
      tabindex: (state: V, options: O, props: ItemProps) => {
        if (state.hasInput) return undefined
        return itemInfoOf(state, options, props).highlighted ? '0' : '-1'
      },
      'data-expanded': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(getCascaderRowState(state, options, itemRowOf(props)).expanded),
      'data-selected': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(getCascaderRowState(state, options, itemRowOf(props)).selected),
      'data-checked': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(getCascaderRowState(state, options, itemRowOf(props)).checked),
      'data-indeterminate': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(getCascaderRowState(state, options, itemRowOf(props)).indeterminate),
      'data-disabled': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(itemInfoOf(state, options, props).disabled),
      'data-highlighted': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(itemInfoOf(state, options, props).highlighted),
      'data-loading': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(itemInfoOf(state, options, props).loading),
      'data-load-error': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(itemInfoOf(state, options, props).loadError),
      'data-leaf': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(!itemInfoOf(state, options, props).isParent),
      'data-level': (state: V, options: O, props: ItemProps) =>
        String(itemInfoOf(state, options, props).level),
      'data-selectable': (state: V, options: O, props: ItemProps) =>
        cascaderFlag(itemInfoOf(state, options, props).selectable),
    },
    on: {
      click: (event: Event, part: PartContext) => {
        const props = part.props as ItemProps
        cascaderApiOf(part).controller.onItemClick(
          props.value,
          Boolean(props.column?.results),
          event,
        )
      },
      mousedown: (event: Event, part: PartContext) => {
        if ((part.state as V).hasInput) event.preventDefault()
      },
      focusin: (event: Event, part: PartContext) => {
        if (event.target === part.el) {
          cascaderApiOf(part).controller.onItemFocus((part.props as ItemProps).value)
        }
      },
      pointermove: (event: Event, part: PartContext) =>
        cascaderApiOf(part).controller.onItemPointerMove((part.props as ItemProps).value, event),
      pointerleave: (_: Event, part: PartContext) =>
        cascaderApiOf(part).controller.onItemPointerLeave((part.props as ItemProps).value),
    },
    bind: (el: Element, part: PartContext) => {
      const { controller } = cascaderApiOf(part)
      const props = () => part.props as ItemProps
      const check = () =>
        checkCascaderItem({
          value: props().value,
          column: props().column,
          isItemEqualToValue: comparerOf(part.options as O),
        })
      check()
      let last = props().value
      const unregister = controller.registerItem(el as HTMLElement, () => props().value)
      const stop = part.watchProps?.(() => {
        if (Object.is(last, props().value)) return
        last = props().value
        check()
      })
      return () => {
        stop?.()
        unregister()
      }
    },
    state: (state: V, options: O, props: ItemProps) =>
      getCascaderRowState(state, options, itemRowOf(props)),
  }),
  itemText: slot({
    props: { key: keyProp(), row: rowProp() },
  }),
  itemIndicator: slot({
    props: {
      key: keyProp(),
      row: rowProp(),
      keepMounted: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether to keep the indicator mounted while the item is not selected.',
      }),
    },
    present: (state: V, options: O, props: RowProps & { keepMounted?: boolean }) => {
      if (props.keepMounted) return true
      const current = getCascaderRowState(state, options, props.row)
      return current.selected || current.checked || current.indeterminate
    },
    instant: true,
    attrs: {
      'aria-hidden': 'true',
      'data-selected': (state: V, options: O, props: RowProps) =>
        cascaderFlag(getCascaderRowState(state, options, props.row).selected),
      'data-checked': (state: V, options: O, props: RowProps) =>
        cascaderFlag(getCascaderRowState(state, options, props.row).checked),
      'data-indeterminate': (state: V, options: O, props: RowProps) =>
        cascaderFlag(getCascaderRowState(state, options, props.row).indeterminate),
    },
    on: {
      click: (event: Event, part: PartContext) => {
        const { row } = part.props as RowProps
        if (row) cascaderApiOf(part).controller.onIndicatorClick(row.value, event)
      },
    },
    state: (state: V, options: O, props: RowProps) => {
      const current = getCascaderRowState(state, options, props.row)
      return {
        selected: current.selected,
        checked: current.checked,
        indeterminate: current.indeterminate,
      }
    },
  }),
  itemIcon: slot({
    props: { key: keyProp(), row: rowProp() },
    present: (state: V, options: O, props: RowProps) =>
      rowInfoOf(state, options, props.row).isParent,
    instant: true,
    attrs: {
      'aria-hidden': 'true',
      'data-expanded': (state: V, options: O, props: RowProps) =>
        cascaderFlag(rowInfoOf(state, options, props.row).expanded),
      'data-loading': (state: V, options: O, props: RowProps) =>
        cascaderFlag(rowInfoOf(state, options, props.row).loading),
      'data-load-error': (state: V, options: O, props: RowProps) =>
        cascaderFlag(rowInfoOf(state, options, props.row).loadError),
    },
    state: (state: V, options: O, props: RowProps) => {
      const info = rowInfoOf(state, options, props.row)
      return { expanded: info.expanded, loading: info.loading, loadError: info.loadError }
    },
  }),
  empty: slot({
    present: (state: V, options: O) => cascaderControllerOf(state, options).isEmpty(),
    instant: true,
  }),
  status: slot({
    attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
  }),
})

/**
 * Cascader as a primitive (01 · The primitive): a Trigger that opens columns of a hierarchy in a
 * popup, or the columns alone, inline. `CascaderController` is its runtime, one per instance, made
 * with the state. The Root renders no element: the renderer keeps the Popover's Root around it
 * (inline too), passes its open state as `open` and its store as `popover` (`pickerPopoverOf`),
 * runs `api.openChange` around the author's `onOpenChange`, renders the hidden inputs after the
 * Root's children and calls `api.sync()` after each commit. The Trigger, Portal, Positioner,
 * Popup, Arrow and Backdrop are the Popover's; the Trigger takes `getCascaderTriggerAttrs` and the
 * Popup `getCascaderPopupAttrs`.
 */
export const cascaderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'cascader',
  options: cascaderOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'trigger',
      value: cascaderValueOf as never,
      disabled: isCascaderDisabled as never,
      parts: ['label', 'value'],
    }),
    /* @__PURE__ */ pressable({
      slot: 'clear',
      disabled: isClearDisabled as never,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton !== false,
    }),
  ],
  state: cascaderState as never,
  api: cascaderApi as never,
  slots: cascaderSlots,
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const cascaderTags = {
  label: 'div',
  value: 'span',
  icon: 'span',
  clear: 'button',
  input: 'input',
  columns: 'div',
  columnsStatus: 'div',
  column: 'div',
  item: 'div',
  itemText: 'span',
  itemIndicator: 'span',
  itemIcon: 'span',
  empty: 'div',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const cascaderSamples = {
  value: [null, 'tokyo'],
  defaultValue: [undefined, 'paris'],
  name: [undefined, 'place'],
}

const cascaderColumns: PartNode = {
  part: 'Columns',
  bind: { 'aria-label': { when: '!field', value: 'Places' } },
  fn: { args: ['$column'] },
  children: [
    {
      part: 'Column',
      bind: { column: '$column', key: '$column.level' },
      fn: { args: ['$item'] },
      children: [
        {
          part: 'Item',
          bind: { value: '$item', key: '$item' },
          children: [
            { part: 'ItemIndicator', children: ['✓'] },
            { part: 'ItemText' },
            { part: 'ItemIcon' },
          ],
        },
      ],
    },
  ],
}

const cascaderSearch: PartNode[] = [
  { part: 'Input', props: { 'aria-label': 'Search' } },
  cascaderColumns,
  { part: 'Empty', children: ['No places'] },
]

const cascaderList = (value: string) => ({
  from: value,
  list: ['multiple', `!${value}=null`, `!${value}[]`],
  omit: true as const,
})

/**
 * The parts the server HTML renders, in their nesting (BN-626): `getItemChildren` and
 * `itemToStringLabel` are lookups over the five places, `multiple` puts the value in a list, and
 * `inline` writes the Input and the Columns with no popup.
 */
export const cascaderTree: PartTree = {
  component: 'Cascader',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Place'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        props: { items: ['asia', 'europe'] },
        calls: {
          getItemChildren: { map: { asia: ['japan'], japan: ['tokyo'], europe: ['paris'] } },
          itemToStringLabel: {
            map: { asia: 'ASIA', europe: 'EUROPE', japan: 'JAPAN', tokyo: 'TOKYO', paris: 'PARIS' },
          },
        },
        bind: {
          multiple: { from: 'multiple', omit: true },
          value: /* @__PURE__ */ cascaderList('value'),
          defaultValue: /* @__PURE__ */ cascaderList('defaultValue'),
        },
        handlers: { onValueChange: 'value?' },
        children: [
          { part: 'Label', when: '!field', children: ['Place'] },
          { part: 'Fragment', when: 'inline', children: cascaderSearch },
          {
            part: 'Fragment',
            when: '!inline',
            children: [
              {
                part: 'Trigger',
                children: [
                  { part: 'Value', props: { placeholder: 'Choose a place' } },
                  { part: 'Icon' },
                ],
              },
              { part: 'Clear' },
              {
                part: 'Portal',
                when: '!inPlace',
                children: [
                  {
                    part: 'Positioner',
                    keep: true,
                    children: [
                      {
                        part: 'Popup',
                        children: [
                          { part: 'Input', props: { 'aria-label': 'Search' } },
                          cascaderColumns,
                          { part: 'Empty', children: ['No places'] },
                          { part: 'Status' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { part: 'Field.Description', children: ['Pick a place'] },
    ],
  },
}
