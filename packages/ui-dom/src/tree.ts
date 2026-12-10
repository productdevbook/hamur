import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  compareItemEquality,
  defaultItemEquality,
  getTreeItemState,
  getTreeLabels,
  isTreeDirty,
  isTreeFilled,
  styleToString,
  createChangeEventDetails,
  createTreeModel,
  createTreeModelFromItems,
  createTreeValueMatcher,
  getListboxRangeValue,
  getListboxToggleAllValue,
  getListboxValueAfterPress,
  getTreeAnnouncement,
  getTreeAriaProps,
  getTreeCascadeChanges,
  getTreeCheckedStates,
  getTreeDropPosition,
  getTreeItemAriaProps,
  getTreeKeyMove,
  getTreeKeyTarget,
  getTreeKeyboardDrop,
  getTreeModelRows,
  getTreeMoveValidity,
  getTreeRemovalTarget,
  getTreeRowSelectionData,
  getTreeSelectFilter,
  getTreeSelectedValues,
  getTreeSiblingsToExpand,
  getTreeTabStop,
  getTreeUnloadedChecked,
  isTreeExpandSiblingsKey,
  normalizeTreeCascadeValue,
  projectTreeCascadeValue,
  stringifyAsLabel,
  toNativeEvent,
  toggleTreeChecked,
  toggleTreeCheckedAll,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  ItemEqualityComparer,
  Props,
  TreeAnnouncement,
  TreeCascadeValue,
  TreeCheckedState,
  TreeDropPosition,
  TreeEntry,
  TreeLabels,
  TreeModel,
  TreeMoveDetails,
  TreeNode,
  TreeOrientation,
  TreeRow,
  TreeSelectFilter,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Typeahead } from './popups/typeahead'
import { Timeout } from './popups/timeout'
import { getListboxHiddenInputs } from './listbox'
import { isEditableTarget } from './editable-target'
import { LiveStatus } from './live-status'
import { autoScrollOnDrag } from './drag-auto-scroll'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  linked,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  FieldState,
  Linked,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import {
  collapsibleApi,
  collapsiblePanelState,
  getPanelAnimationOverride,
  panelRenderOf,
  panelSizeOf,
} from './collapsible'
import type { CollapsibleApi, CollapsibleKind, CollapsibleRenderer } from './collapsible'
import { eventAt } from './event-at'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'
import { keysAfterRows } from './keys-after-rows'
import { createVirtualizerRegistry, withVirtualizerHighlight } from './virtualizer-host'
import type { VirtualizerRegistry } from './virtualizer-host'

/**
 * The DOM glue of Tree and TreeSelect: the registry of mounted items, the roving tab stop (or the
 * highlight of TreeSelect.Input), the keyboard (APG's tree pattern, `*`, typeahead, ranges, select
 * all), presses on rows, toggles and indicators, `loadChildren` with an AbortSignal, the status
 * region, `beforematch`, drag and drop and the keyboard move, the form's `reset` and the
 * development warnings. The adapters hold `value` and `expanded` and render what `getItemInfo`
 * says.
 */

/** What caused a change: a click, a key, a pointer drop, or something else (`none`). */
export type TreeCommitReason = 'pointer' | 'keyboard' | 'drop' | 'none'

export interface TreeHighlightDetails {
  reason: 'keyboard' | 'none'
  /** The index of the row in the visible rows. */
  index: number
  event: Event | undefined
}

/** What a mounted item tells the controller about itself. */
export interface TreeItemMeta {
  value: unknown
  /** The value of the enclosing item; `null` at the top level. */
  parent: unknown
  disabled: boolean
  /** The item's own `selectable`; `undefined` takes the root's. */
  selectable: boolean | undefined
  expandable: boolean
  /** Whether a Group is rendered for the item (mounted or not). */
  hasGroup: boolean
  active: boolean
  /** The position in the visible rows (flat shape). */
  index?: number | undefined
  /** The `label` prop. */
  label?: string | undefined
  /** The text typeahead matches: ItemText, else ItemContent. */
  getText(): string
}

/** The extra fields of a value change's details. */
export interface TreeValueChangeExtra {
  /** The pressed or focused item's value. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}

/** The extra fields of an expansion change's details. */
export interface TreeExpandedChangeExtra {
  /** One toggle: the item and whether it opens. */
  item?: unknown
  open?: boolean | undefined
  /** Several items at once (`*`, find-in-page). */
  items?: unknown[] | undefined
}

export interface TreeLoadChildrenOptions {
  signal: AbortSignal
}

export interface TreeControllerParams {
  multiple: boolean
  cascade: boolean
  cascadeValue: TreeCascadeValue
  /** The root's `selectable`. */
  selectable: boolean
  disallowEmptySelection: boolean
  expandOnPress: boolean
  readOnly: boolean
  disabled: boolean
  orientation: TreeOrientation
  loopFocus: boolean
  direction: 'ltr' | 'rtl'
  allowMove: boolean
  isItemEqualToValue: ItemEqualityComparer
  /** The whole tree as data; the registry is used when `undefined`. */
  items?: readonly unknown[] | undefined
  getItemChildren?: ((item: any) => readonly unknown[] | null | undefined) | undefined
  /**
   * Internal (JSON Tree View): `open` builds the model through the open items only, a closed item
   * that `isItemBranch` calls a parent standing as one whose children are not built. A filter
   * query builds every item. Default `all`.
   */
  modelScope?: 'all' | 'open' | undefined
  /** With `modelScope: 'open'`: whether a closed item of `items` is a parent. */
  isItemBranch?: ((item: any) => boolean) | undefined
  virtualized?: boolean | undefined
  itemToStringLabel?: ((item: any) => string) | undefined
  isItemDisabled?: ((item: any) => boolean) | undefined
  /** `roving` moves DOM focus (Tree); `virtual` keeps it in TreeSelect.Input and highlights. */
  focusMode?: 'roving' | 'virtual' | undefined
  /** TreeSelect.Input's query and how an item's text matches it (`null`: the app filters). */
  getFilter?:
    | (() => {
        query: string
        match: ((text: string, query: string, value: unknown) => boolean) | null
      } | null)
    | undefined
  labels: TreeLabels
  locale?: Intl.LocalesArgument | undefined
  defaultValue?: unknown
  loadChildren?:
    | ((
        item: any,
        options: TreeLoadChildrenOptions,
      ) => Promise<readonly unknown[] | void> | unknown)
    | undefined
  onLoadChildrenError?: ((item: any, error: unknown) => void) | undefined
  canMove?: ((details: TreeMoveDetails) => boolean) | undefined
  onItemMove?:
    | ((details: TreeMoveDetails, eventDetails: ChangeEventDetails<TreeCommitReason>) => void)
    | undefined
  onItemHighlighted?: ((value: unknown, details: TreeHighlightDetails) => void) | undefined
  onHighlightChange?: ((value: unknown) => void) | undefined
  getValue(): unknown
  getExpanded(): readonly unknown[]
  /** Reports a new value; the adapter builds the details and commits unless canceled. */
  commit(value: unknown, reason: TreeCommitReason, event: Event, extra: TreeValueChangeExtra): void
  /** Reports a new expansion; returns whether it was applied (not canceled). */
  commitExpanded(
    expanded: unknown[],
    reason: TreeCommitReason,
    event: Event | undefined,
    extra: TreeExpandedChangeExtra,
  ): boolean
  /** An item pressed in a way that picks it (TreeSelect closes a single picker on it). */
  onItemPress?: ((value: unknown, event: Event) => void) | undefined
  /** The controller's own state changed (registry, focus, loading, moves): render again. */
  onStateChange(): void
  /**
   * The registered items changed (an item mounted, unmounted or read its meta again); defaults to
   * `onStateChange`. The controller reads the new registry at once, so a renderer may coalesce it.
   */
  onItemsChange?: (() => void) | undefined
}

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface TreeKeyboardEvent {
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
  stopPropagation(): void
}

/** What an item renders, from the controller's snapshot. */
export interface TreeItemInfo {
  /** Whether the controller knows the item (it registered, or `items` holds it). */
  known: boolean
  level: number
  posinset: number | undefined
  setsize: number | undefined
  /** Whether the item is a parent. */
  branch: boolean
  expanded: boolean
  selectable: boolean
  selected: boolean
  checked: TreeCheckedState
  disabled: boolean
  tabStop: boolean
  highlighted: boolean
  loading: boolean
  loadError: boolean
  match: boolean
  /** Filtered out by TreeSelect.Input: the item renders nothing. */
  hidden: boolean
  moving: boolean
  dropTarget: TreeDropPosition | null
}

interface Registration {
  element: HTMLElement
  getMeta(): TreeItemMeta
}

interface Snapshot {
  model: TreeModel
  rows: TreeRow[]
  rowIndex: Map<TreeNode, number>
  checked: Map<TreeNode, TreeCheckedState> | null
  filter: TreeSelectFilter | null
  tabStop: TreeNode | null
  isExpanded(node: TreeNode): boolean
  selected(value: unknown): boolean
}

const NO_STORE = { select: () => null }
/** React Aria's DropZone activation delay: a hovered closed parent opens after it. */
const DRAG_EXPAND_DELAY = 800

/** A list of values compared with the tree's comparer. */
class ValueList {
  values: unknown[] = []

  constructor(private readonly getComparer: () => ItemEqualityComparer) {}

  has(value: unknown) {
    const comparer = this.getComparer()
    return this.values.some((entry) => compareItemEquality(entry, value, comparer))
  }

  add(value: unknown) {
    if (!this.has(value)) {
      this.values = [...this.values, value]
    }
  }

  delete(value: unknown) {
    const comparer = this.getComparer()
    const next = this.values.filter((entry) => !compareItemEquality(entry, value, comparer))
    const changed = next.length !== this.values.length
    this.values = next
    return changed
  }
}

export class TreeController {
  private registrations = new Map<HTMLElement, Registration>()
  private revision = 0
  private stateRevision = 0
  private snapshot: Snapshot | null = null
  private snapshotKey: unknown[] = []
  private typeahead: Typeahead
  private labelsList: Array<string | null> = []
  private typeaheadIndex = -1
  private typeaheadRows: TreeRow[] = []
  /** The last focused item: it keeps the tab stop after focus leaves. */
  private focusedValue: unknown = undefined
  private hasFocus = false
  /** The highlighted item: the focused one, or TreeSelect.Input's active descendant. */
  private highlightedValue: unknown = undefined
  private anchor: { value: unknown; baseValue: unknown[] } | null = null
  private loads: Array<{ value: unknown; controller: AbortController }> = []
  private loadErrors: ValueList
  private emptied: ValueList
  private loaded: ValueList
  private moving: unknown[] | null = null
  private dropTarget: { value: unknown; position: TreeDropPosition } | null = null
  private dragExpand = new Timeout()
  private dragExpandValue: unknown = undefined
  private pending: { index: number; restore: boolean } | null = null
  private pendingTimeout = new Timeout()
  private status = new LiveStatus()
  private root: HTMLElement | null = null
  private form: HTMLFormElement | null = null
  /** The model before the commit whose items are unregistering, while that commit runs. */
  private commitModel: TreeModel | undefined = undefined
  private committing = false
  /** The focused item that unmounted, resolved once the commit that unmounted it ended. */
  private removed: {
    node: TreeNode | undefined
    model: TreeModel | undefined
    focus: boolean
    resolved: boolean
  } | null = null

  constructor(private readonly getParams: () => TreeControllerParams) {
    const comparer = () => this.getParams().isItemEqualToValue
    this.loadErrors = new ValueList(comparer)
    this.emptied = new ValueList(comparer)
    this.loaded = new ValueList(comparer)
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
          this.goTo(this.typeaheadRows, index, 'keyboard', toNativeEvent(event))
        },
        onTyping: undefined,
        resetMs: 750,
      }),
      -1,
    )
  }

  // -------------------------------------------------------------------------------------------
  // Registry and snapshot
  // -------------------------------------------------------------------------------------------

  /** Registers a mounted item; returns the cleanup for when it unmounts. */
  registerItem = (element: HTMLElement, getMeta: () => TreeItemMeta) => {
    this.registrations.set(element, { element, getMeta })
    this.invalidateItems()
    if (this.pending) {
      this.pendingTimeout.start(0, () => this.flushPending())
    }
    return () => {
      this.openCommit()
      const wasFocused = contains(element, activeElement(ownerDocument(element)))
      const previous = this.snapshot
      const meta = getMeta()
      this.registrations.delete(element)
      if (!this.matches(this.focusedValue, meta.value) && !wasFocused) {
        this.invalidateItems()
        return
      }
      const node = previous ? this.findNodeIn(previous.model, meta.value) : undefined
      if (this.isVirtual() && node) {
        // A virtualized row scrolled away: focus comes back when it mounts again.
        if ((wasFocused || this.hasFocus) && !this.pending && previous) {
          const index = previous.rows.findIndex((row) => row.node === node)
          if (index !== -1) {
            this.pending = { index, restore: true }
          }
        }
        this.invalidateItems()
        return
      }
      const model = this.commitModel ?? previous?.model
      this.removed = {
        node: model ? this.findNodeIn(model, meta.value) : undefined,
        model,
        focus: wasFocused || this.hasFocus,
        resolved: false,
      }
      this.invalidate()
    }
  }

  /**
   * The items one commit unmounts unregister in the renderer's order (Svelte's before the focused
   * one): where the focus goes is resolved against the model before the commit, after it.
   */
  private openCommit() {
    if (this.committing) {
      return
    }
    this.committing = true
    this.commitModel = this.snapshot?.model
    queueMicrotask(() => {
      this.committing = false
      this.commitModel = undefined
      this.focusAfterRemoval()
    })
  }

  /** Whether a focused item unmounted and where its focus goes is not resolved yet. */
  get removalPending() {
    return Boolean(this.removed && !this.removed.resolved)
  }

  /** A mounted item's meta changed (disabled, a Group appeared, a new index): read it again. */
  itemChanged() {
    this.invalidateItems()
  }

  /** The number of registered items. */
  get size() {
    return this.registrations.size
  }

  /** The values of the registered items. */
  getRegisteredValues() {
    return Array.from(this.registrations.values(), (entry) => entry.getMeta().value)
  }

  private matches(a: unknown, b: unknown) {
    return (
      a !== undefined &&
      b !== undefined &&
      compareItemEquality(a, b, this.getParams().isItemEqualToValue)
    )
  }

  private findNodeIn(model: TreeModel, value: unknown) {
    return value === undefined ? undefined : model.find(value)
  }

  private invalidate() {
    this.revision += 1
    this.notify()
  }

  private invalidateItems() {
    this.revision += 1
    const params = this.getParams()
    if (params.onItemsChange) {
      params.onItemsChange()
    } else {
      this.notify()
    }
  }

  private touch() {
    this.stateRevision += 1
    this.notify()
  }

  private notify() {
    this.getParams().onStateChange()
  }

  private isVirtual() {
    const params = this.getParams()
    return Boolean(params.virtualized) && params.items != null
  }

  private getOrderedRegistrations() {
    const list = Array.from(this.registrations.values()).filter(
      (entry) => entry.element.isConnected,
    )
    list.sort((a, b) =>
      a.element === b.element
        ? 0
        : a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
    )
    return list
  }

  /** The registration of a value, if the item is mounted. */
  private getRegistration(value: unknown): Registration | undefined {
    const comparer = this.getParams().isItemEqualToValue
    for (const entry of this.registrations.values()) {
      if (
        entry.element.isConnected &&
        compareItemEquality(entry.getMeta().value, value, comparer)
      ) {
        return entry
      }
    }
    return undefined
  }

  private buildModel(isOpen: (value: unknown) => boolean, filtering: boolean): TreeModel {
    const params = this.getParams()
    const comparer = params.isItemEqualToValue
    if (params.items) {
      const metaOf = new Map<unknown, TreeItemMeta>()
      for (const entry of this.registrations.values()) {
        const meta = entry.getMeta()
        metaOf.set(meta.value, meta)
      }
      const getItemChildren = params.getItemChildren
      const openOnly = params.modelScope === 'open' && !filtering
      const isItemBranch = params.isItemBranch
      return createTreeModelFromItems(params.items, {
        getItemChildren: (item) => {
          if (this.emptied.has(item)) {
            return undefined
          }
          if (openOnly && !isOpen(item)) {
            const branch = isItemBranch ? isItemBranch(item) : getItemChildren?.(item) !== undefined
            return branch ? null : undefined
          }
          return getItemChildren?.(item) as readonly unknown[] | null | undefined
        },
        isItemDisabled: (item) =>
          Boolean(params.isItemDisabled?.(item)) || Boolean(metaOf.get(item)?.disabled),
        isItemSelectable: (item) => metaOf.get(item)?.selectable ?? params.selectable,
        itemToStringLabel: params.itemToStringLabel,
        isItemEqualToValue: comparer,
      })
    }
    const entries: TreeEntry[] = this.getOrderedRegistrations().map((entry) => {
      const meta = entry.getMeta()
      const emptied = this.emptied.has(meta.value)
      const branch = (meta.hasGroup || meta.expandable) && !emptied
      return {
        value: meta.value,
        parent: meta.parent,
        disabled: meta.disabled,
        selectable: meta.selectable ?? params.selectable,
        branch,
        empty: branch && meta.hasGroup && isOpen(meta.value),
        label: meta.label,
      }
    })
    return createTreeModel(entries, comparer)
  }

  /** The model, the visible rows and the derived state, rebuilt only when an input changed. */
  private getSnapshot(): Snapshot {
    if (this.removed && !this.removed.resolved && !this.committing) {
      this.resolveRemoval()
    }
    const params = this.getParams()
    const expanded = params.getExpanded()
    const value = params.getValue()
    const filterInput = params.getFilter?.() ?? null
    const key = [
      this.revision,
      this.stateRevision,
      params.items,
      params.getItemChildren,
      params.modelScope,
      params.isItemBranch,
      expanded,
      value,
      filterInput?.query,
      filterInput?.match,
      params.cascade,
      params.multiple,
      params.selectable,
      params.isItemEqualToValue,
      params.disabled,
    ]
    if (this.snapshot && key.every((entry, index) => Object.is(entry, this.snapshotKey[index]))) {
      return this.snapshot
    }
    const comparer = params.isItemEqualToValue
    const isOpenValue = createTreeValueMatcher(expanded, comparer)
    const model = this.buildModel(
      isOpenValue,
      Boolean(filterInput && filterInput.query !== '' && filterInput.match),
    )
    const filter =
      filterInput && filterInput.query !== ''
        ? getTreeSelectFilter(
            model,
            filterInput.query,
            filterInput.match
              ? (node, query) => filterInput.match!(this.getNodeText(node), query, node.value)
              : null,
          )
        : null
    const isExpanded = (node: TreeNode) =>
      isOpenValue(node.value) || Boolean(filter?.active && filter.revealed.has(node))
    const rows = getTreeModelRows(model, isExpanded, filter?.active ? filter.shown : undefined)
    const rowIndex = new Map<TreeNode, number>()
    rows.forEach((row, index) => rowIndex.set(row.node, index))
    const checked =
      params.cascade && params.multiple
        ? getTreeCheckedStates(model, normalizeTreeCascadeValue(model, value as unknown[]))
        : null
    const selectedValues = getTreeSelectedValues(value, params.multiple)
    const isSelected = createTreeValueMatcher(selectedValues, comparer)
    const active = this.getOrderedRegistrations().find((entry) => entry.getMeta().active)
    const tabStop = params.disabled
      ? null
      : getTreeTabStop({
          model,
          rows,
          focused: this.focusedValue,
          active: active?.getMeta().value,
          selected: checked
            ? model.nodes
                .filter((node) => checked.get(node) === 'checked')
                .map((node) => node.value)
            : selectedValues,
        })
    this.snapshot = {
      model,
      rows,
      rowIndex,
      checked,
      filter,
      tabStop,
      isExpanded,
      selected: isSelected,
    }
    this.snapshotKey = key
    return this.snapshot
  }

  private getNodeText(node: TreeNode) {
    const registration = this.getRegistration(node.value)
    const meta = registration?.getMeta()
    if (meta?.label) {
      return meta.label
    }
    const text = meta?.getText()
    if (text) {
      return text
    }
    if (node.label) {
      return node.label
    }
    return stringifyAsLabel(node.value, this.getParams().itemToStringLabel)
  }

  /** The text of an item, as typeahead and TreeSelect.Value read it. */
  getItemText(value: unknown): string | undefined {
    const node = this.findNodeIn(this.getSnapshot().model, value)
    if (node) {
      return this.getNodeText(node)
    }
    const meta = this.getRegistration(value)?.getMeta()
    return meta?.label || meta?.getText() || undefined
  }

  /** The model of the tree as it stands. */
  getModel() {
    return this.getSnapshot().model
  }

  /** The value as the form submits it: with `cascade`, in the `cascadeValue` form. */
  getFormValue() {
    const params = this.getParams()
    const value = params.getValue()
    if (!params.cascade || !params.multiple) {
      return value
    }
    const model = this.getSnapshot().model
    return projectTreeCascadeValue(
      model,
      normalizeTreeCascadeValue(model, value as unknown[]),
      params.cascadeValue,
    )
  }

  /** The visible rows. */
  getRows() {
    return this.getSnapshot().rows
  }

  /** The filter of TreeSelect.Input, `null` when no query applies. */
  getFilter() {
    return this.getSnapshot().filter
  }

  /** Whether the tree has no items: `items` when given, else the registry (`null` before it). */
  isEmpty(registered: boolean) {
    const params = this.getParams()
    if (params.items) {
      return params.items.length === 0
    }
    return registered ? this.registrations.size === 0 : false
  }

  /** What an item renders. `contextLevel` is its depth from the enclosing items. */
  getItemInfo(value: unknown, contextLevel: number): TreeItemInfo {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const node = this.findNodeIn(snapshot.model, value)
    const branch = node ? node.children !== undefined : false
    const index = node ? snapshot.rowIndex.get(node) : undefined
    const checked =
      node && snapshot.checked ? (snapshot.checked.get(node) ?? 'unchecked') : 'unchecked'
    const filter = snapshot.filter
    return {
      known: Boolean(node),
      level: node?.level ?? contextLevel,
      posinset: index != null ? snapshot.rows[index].posinset : node?.posinset,
      setsize: index != null ? snapshot.rows[index].setsize : node?.setsize,
      branch,
      expanded: branch && node ? snapshot.isExpanded(node) : false,
      selectable: node ? node.selectable : params.selectable,
      selected: snapshot.selected(value),
      checked,
      disabled: params.disabled || Boolean(node?.disabled),
      tabStop: Boolean(node && snapshot.tabStop === node),
      highlighted: this.matches(this.highlightedValue, value),
      loading: this.loads.some((load) => this.matches(load.value, value)),
      loadError: this.loadErrors.has(value),
      match: Boolean(filter?.active && node && filter.matches.has(node)),
      hidden: Boolean(filter?.active && node && !filter.shown.has(node)),
      moving: Boolean(this.moving?.some((entry) => this.matches(entry, value))),
      dropTarget:
        this.dropTarget && this.matches(this.dropTarget.value, value)
          ? this.dropTarget.position
          : null,
    }
  }

  /** Whether a keyboard move is pending. */
  isMoving() {
    return this.moving != null
  }

  /** The value of the highlighted item (`undefined` when none). */
  getHighlightedValue() {
    return this.highlightedValue
  }

  /** The element of the highlighted item, for `aria-activedescendant`. */
  getHighlightedElement() {
    return this.highlightedValue === undefined
      ? null
      : (this.getRegistration(this.highlightedValue)?.element ?? null)
  }

  /** Stops the typing session, the loads and the timers. Items unregister themselves. */
  dispose() {
    this.typeahead.dispose()
    this.pendingTimeout.clear()
    this.dragExpand.clear()
    for (const load of this.loads) {
      load.controller.abort()
    }
    this.loads = []
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  private findRegistration(target: EventTarget | null): Registration | undefined {
    let node = target as Node | null
    while (node) {
      const entry = this.registrations.get(node as HTMLElement)
      if (entry) {
        return entry
      }
      node = node.parentNode
    }
    return undefined
  }

  /** An item received focus: it is the highlighted one and holds the tab stop. */
  onItemFocus(element: HTMLElement) {
    const entry = this.registrations.get(element)
    if (!entry) {
      return
    }
    this.pending = null
    const value = entry.getMeta().value
    this.hasFocus = true
    if (this.matches(this.focusedValue, value) && this.matches(this.highlightedValue, value)) {
      return
    }
    this.focusedValue = value
    this.setHighlighted(value)
    this.touch()
  }

  private setHighlighted(value: unknown) {
    if (
      this.matches(this.highlightedValue, value) ||
      (value === undefined && this.highlightedValue === undefined)
    ) {
      return
    }
    this.highlightedValue = value
    this.getParams().onHighlightChange?.(value === undefined ? null : value)
    this.touch()
  }

  /** Focus left the tree: the typing session, the range and the highlight end. */
  onBlur = (event: {
    relatedTarget: EventTarget | null
    currentTarget: EventTarget | null
    target?: EventTarget | null
  }) => {
    if (contains(event.currentTarget as Element | null, event.relatedTarget as Element | null)) {
      return
    }
    const target = event.target as Element | null | undefined
    if (this.isVirtual() && event.relatedTarget == null && target) {
      queueMicrotask(() => {
        if (target.isConnected) {
          this.leave()
        }
      })
      return
    }
    this.leave()
  }

  private leave() {
    this.typeahead.sync()
    this.anchor = null
    this.pending = null
    this.hasFocus = false
    if (this.getParams().focusMode !== 'virtual') {
      this.setHighlighted(undefined)
    }
  }

  /**
   * Moves to the row at `index`: focus (roving) or highlight (virtual). A virtualized tree asks
   * the app to scroll to a row that is not mounted, which gets focus when it registers.
   */
  private goTo(
    rows: readonly TreeRow[],
    index: number,
    reason: 'keyboard' | 'none',
    event?: Event,
  ) {
    const row = rows[index]
    if (!row) {
      return
    }
    const params = this.getParams()
    const virtual = this.isVirtual()
    const element = this.getRegistration(row.value)?.element ?? null
    if (params.focusMode === 'virtual') {
      this.setHighlighted(row.value)
      if (virtual && !element) {
        params.onItemHighlighted?.(row.value, { reason, index, event })
      }
      element?.scrollIntoView?.({ block: 'nearest' })
      return
    }
    this.pending = !element && virtual ? { index, restore: false } : null
    if (virtual && !element) {
      params.onItemHighlighted?.(row.value, { reason, index, event })
    }
    element?.focus()
  }

  private flushPending() {
    const pending = this.pending
    if (!pending) {
      return
    }
    const row = this.getSnapshot().rows[pending.index]
    const entry = row ? this.getRegistration(row.value) : undefined
    if (!entry) {
      return
    }
    this.pending = null
    const doc = ownerDocument(entry.element)
    const active = activeElement(doc)
    const free =
      !active || active === doc.body || (this.root != null && contains(this.root, active))
    if (free) {
      entry.element.focus({ preventScroll: pending.restore })
    }
  }

  /**
   * The tab stop after the focused item unmounted: its nearest ancestor when a collapse hid it,
   * else its next remaining sibling, else the previous one, else its parent.
   */
  private resolveRemoval() {
    const removed = this.removed!
    const node = removed.node
    removed.resolved = true
    const params = this.getParams()
    const isOpen = createTreeValueMatcher(params.getExpanded(), params.isItemEqualToValue)
    const registered = (value: unknown) => Boolean(this.getRegistration(value))
    let target: unknown = undefined
    if (node && !registered(node.value)) {
      for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
        if (registered(ancestor.value) && !isOpen(ancestor.value)) {
          target = ancestor.value
          break
        }
      }
      if (target === undefined) {
        const remaining = createTreeModel(
          this.getOrderedRegistrations().map((entry) => ({
            value: entry.getMeta().value,
            parent: entry.getMeta().parent,
          })),
          params.isItemEqualToValue,
        )
        target = getTreeRemovalTarget(node, removed.model!, remaining)?.value
      }
    }
    this.focusedValue = target
    this.stateRevision += 1
  }

  private focusAfterRemoval() {
    const removed = this.removed
    if (!removed) {
      return
    }
    if (!removed.resolved) {
      this.resolveRemoval()
      this.notify()
    }
    this.removed = null
    if (
      !removed.focus ||
      this.getParams().focusMode === 'virtual' ||
      this.focusedValue === undefined
    ) {
      return
    }
    const element = this.getRegistration(this.focusedValue)?.element
    if (!element) {
      return
    }
    const doc = ownerDocument(element)
    const active = activeElement(doc)
    if (!active || active === doc.body) {
      element.focus()
    }
  }

  /**
   * Moves focus to the item with this value, for a controlled `highlightedValue`. Only while focus
   * is inside the tree (or in virtual mode): it never takes focus from the rest of the page.
   */
  highlightValue(value: unknown) {
    const params = this.getParams()
    if (value == null || (!this.hasFocus && params.focusMode !== 'virtual')) {
      return
    }
    if (this.matches(this.highlightedValue, value)) {
      return
    }
    const rows = this.getSnapshot().rows
    const index = rows.findIndex((row) => this.matches(row.value, value))
    if (index !== -1) {
      this.goTo(rows, index, 'none')
    }
  }

  /** Focuses the item that holds the tab stop, for the hidden input and TreeSelect's open. */
  focusTabStop() {
    const snapshot = this.getSnapshot()
    const node = snapshot.tabStop
    if (!node) {
      return
    }
    if (this.getParams().focusMode === 'virtual') {
      this.setHighlighted(node.value)
      return
    }
    this.getRegistration(node.value)?.element.focus()
  }

  /** The element of the item holding the tab stop. */
  getTabStopElement() {
    const node = this.getSnapshot().tabStop
    return node ? (this.getRegistration(node.value)?.element ?? null) : null
  }

  /** Forgets the last focused item, so the first-entry rules pick the tab stop again. */
  resetFocus() {
    this.focusedValue = undefined
    this.highlightedValue = undefined
    this.touch()
  }

  /** Highlights the first visible item, for TreeSelect.Input when nothing is highlighted. */
  highlightFirst() {
    const rows = this.getSnapshot().rows
    if (rows.length > 0) {
      this.setHighlighted(rows[0].value)
    }
  }

  /** Clears the highlight (TreeSelect closing). */
  clearHighlight() {
    this.setHighlighted(undefined)
  }

  // -------------------------------------------------------------------------------------------
  // Expansion and loading
  // -------------------------------------------------------------------------------------------

  private needsLoad(node: TreeNode) {
    const params = this.getParams()
    if (!params.loadChildren || node.children !== null || this.loaded.has(node.value)) {
      return false
    }
    return !this.getRegistration(node.value)?.getMeta().hasGroup
  }

  private isLoading(value: unknown) {
    return this.loads.some((load) => this.matches(load.value, value))
  }

  private abortLoad(value: unknown) {
    const kept = []
    for (const load of this.loads) {
      if (this.matches(load.value, value)) {
        load.controller.abort()
      } else {
        kept.push(load)
      }
    }
    if (kept.length !== this.loads.length) {
      this.loads = kept
      this.touch()
    }
  }

  /** Loads the children of an item; resolves with the number of children, or rejects. */
  private load(node: TreeNode): Promise<number | null> {
    const params = this.getParams()
    const value = node.value
    this.abortLoad(value)
    const controller = new AbortController()
    this.loads = [...this.loads, { value, controller }]
    this.loadErrors.delete(value)
    this.touch()
    const name = this.getNodeText(node)
    this.announceEvent({ type: 'loading', name })
    let result: unknown
    try {
      result = params.loadChildren!(value, { signal: controller.signal })
    } catch (error) {
      result = Promise.reject(error)
    }
    return Promise.resolve(result).then(
      (children) => {
        if (controller.signal.aborted) {
          return null
        }
        this.loads = this.loads.filter((load) => load.controller !== controller)
        this.loaded.add(value)
        const count = Array.isArray(children) ? children.length : null
        if (count === 0) {
          this.emptied.add(value)
          this.invalidate()
          this.announceEvent({ type: 'empty', name })
          return 0
        }
        this.touch()
        return count ?? -1
      },
      (error) => {
        if (controller.signal.aborted) {
          return null
        }
        this.loads = this.loads.filter((load) => load.controller !== controller)
        this.loadErrors.add(value)
        this.touch()
        this.getParams().onLoadChildrenError?.(value, error)
        this.announceEvent({ type: 'loadError', name })
        return null
      },
    )
  }

  private announceLoaded(node: TreeNode, count: number) {
    const name = this.getNodeText(node)
    if (count >= 0) {
      this.announceEvent({ type: 'loaded', name, count })
      return
    }
    // The promise gave no children: count the ones that render once the expansion commits.
    setTimeout(() => {
      const current = this.findNodeIn(this.getSnapshot().model, node.value)
      const rendered = Array.isArray(current?.children) ? current.children.length : 0
      this.announceEvent({ type: 'loaded', name, count: rendered })
    }, 0)
  }

  /** Opens or closes an item: an open that needs children loads them first. */
  setExpanded(value: unknown, open: boolean, reason: TreeCommitReason, event: Event | undefined) {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const node = this.findNodeIn(snapshot.model, value)
    if (!node || node.children === undefined || (params.disabled && reason !== 'none')) {
      return
    }
    if (node.disabled && reason !== 'none') {
      return
    }
    const expanded = params.getExpanded()
    const isOpen = createTreeValueMatcher(expanded, params.isItemEqualToValue)(node.value)
    if (!open) {
      if (this.isLoading(node.value)) {
        this.abortLoad(node.value)
        return
      }
      if (!isOpen) {
        return
      }
      const focusInside = this.isFocusWithin(node)
      const applied = params.commitExpanded(
        expanded.filter(
          (entry) => !compareItemEquality(entry, node.value, params.isItemEqualToValue),
        ),
        reason,
        event,
        { item: node.value, open: false },
      )
      if (applied) {
        this.announceEvent({ type: 'collapsed', name: this.getNodeText(node) })
        if (focusInside) {
          this.focusedValue = node.value
          this.touch()
          if (params.focusMode === 'virtual') {
            this.setHighlighted(node.value)
          } else {
            this.getRegistration(node.value)?.element.focus()
          }
        }
      }
      return
    }
    if (isOpen) {
      return
    }
    if (this.needsLoad(node)) {
      if (this.isLoading(node.value)) {
        return
      }
      void this.load(node).then((count) => {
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
          this.announceLoaded(node, count)
        }
      })
      return
    }
    const applied = params.commitExpanded([...expanded, node.value], reason, event, {
      item: node.value,
      open: true,
    })
    if (applied) {
      this.announceEvent({ type: 'expanded', name: this.getNodeText(node) })
    }
  }

  private isFocusWithin(node: TreeNode) {
    const params = this.getParams()
    if (params.focusMode === 'virtual') {
      const highlighted = this.findNodeIn(this.getSnapshot().model, this.highlightedValue)
      return Boolean(highlighted && highlighted !== node && isWithin(highlighted, node))
    }
    const element = this.getRegistration(node.value)?.element
    if (!element) {
      return false
    }
    const active = activeElement(ownerDocument(element))
    return Boolean(active && active !== element && contains(element, active))
  }

  /** Toggles an item's expansion. */
  toggleExpanded(value: unknown, reason: TreeCommitReason, event: Event | undefined) {
    const node = this.findNodeIn(this.getSnapshot().model, value)
    if (!node) {
      return
    }
    const open = this.getSnapshot().isExpanded(node) || this.isLoading(value)
    this.setExpanded(value, !open, reason, event)
  }

  /** `*`: expands every closed enabled sibling of the item, loading those that need it. */
  private expandSiblings(node: TreeNode, event: Event) {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const siblings = getTreeSiblingsToExpand(snapshot.model, node, snapshot.isExpanded)
    if (siblings.length === 0) {
      return
    }
    const now = siblings.filter((sibling) => !this.needsLoad(sibling))
    const later = siblings.filter((sibling) => this.needsLoad(sibling))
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
      this.announceEvent({ type: 'expandedSiblings', count: now.length })
      return
    }
    void Promise.all(later.map((sibling) => this.load(sibling))).then((counts) => {
      const loadedSiblings = later.filter(
        (_, index) => counts[index] != null && counts[index] !== 0,
      )
      if (loadedSiblings.length > 0) {
        const latest = this.getParams()
        latest.commitExpanded(
          [...latest.getExpanded(), ...loadedSiblings.map((sibling) => sibling.value)],
          'keyboard',
          event,
          { items: loadedSiblings.map((sibling) => sibling.value) },
        )
      }
      this.announceEvent({ type: 'expandedSiblings', count: now.length + loadedSiblings.length })
    })
  }

  /** Find-in-page revealed a `hiddenUntilFound` group: opens its item and the closed ancestors. */
  revealForMatch(value: unknown, event: Event | undefined) {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const node = this.findNodeIn(snapshot.model, value)
    if (!node) {
      return
    }
    const isOpen = createTreeValueMatcher(params.getExpanded(), params.isItemEqualToValue)
    const toOpen: unknown[] = []
    for (let current: TreeNode | null = node; current; current = current.parent) {
      if (current.children !== undefined && !isOpen(current.value)) {
        toOpen.unshift(current.value)
      }
    }
    if (toOpen.length > 0) {
      params.commitExpanded([...params.getExpanded(), ...toOpen], 'none', event, {
        item: value,
        open: true,
        items: toOpen,
      })
    }
  }

  // -------------------------------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------------------------------

  private canChangeValue(node: TreeNode) {
    const params = this.getParams()
    return !params.disabled && !params.readOnly && !node.disabled && node.selectable
  }

  private commitValue(
    next: unknown,
    node: TreeNode | undefined,
    reason: TreeCommitReason,
    event: Event,
  ) {
    const params = this.getParams()
    const extra: TreeValueChangeExtra = { item: node?.value }
    if (params.cascade && params.multiple) {
      extra.changed = getTreeCascadeChanges(
        this.getSnapshot().model,
        params.getValue() as unknown[],
        next as unknown[],
      )
    }
    params.commit(next, reason, event, extra)
  }

  /** Toggles or selects an item the way a press does; returns whether it acted. */
  private selectNode(node: TreeNode, event: Event, reason: TreeCommitReason) {
    const params = this.getParams()
    if (!this.canChangeValue(node)) {
      return false
    }
    const snapshot = this.getSnapshot()
    if (params.multiple && params.cascade) {
      const next = toggleTreeChecked({
        model: snapshot.model,
        value: params.getValue() as unknown[],
        itemValue: node.value,
        cascadeValue: params.cascadeValue,
      })
      if (!next) {
        return false
      }
      if (params.disallowEmptySelection && next.length === 0) {
        return true
      }
      const unloaded =
        params.cascadeValue === 'leaves' && params.loadChildren
          ? getTreeUnloadedChecked(snapshot.model, next).filter(
              (entry) => isWithin(entry, node) && this.needsLoad(entry),
            )
          : []
      if (unloaded.length > 0) {
        void Promise.all(unloaded.map((entry) => this.load(entry)))
          .then(
            // The app renders the loaded children before they count.
            () => new Promise((resolve) => setTimeout(resolve, 0)),
          )
          .then(() => {
            const latest = this.getParams()
            const model = this.getSnapshot().model
            const after = toggleTreeChecked({
              model,
              value: latest.getValue() as unknown[],
              itemValue: node.value,
              cascadeValue: latest.cascadeValue,
              force: true,
            })
            if (after) {
              this.commitValue(after, node, reason, event)
            }
          })
        return true
      }
      this.anchor = { value: node.value, baseValue: next }
      this.commitValue(next, node, reason, event)
      this.announceSelection(node, snapshot.checked?.get(node) === 'checked')
      return true
    }
    const result = getListboxValueAfterPress({
      multiple: params.multiple,
      value: params.getValue(),
      itemValue: node.value,
      comparer: params.isItemEqualToValue,
    })
    if (
      result &&
      params.multiple &&
      params.disallowEmptySelection &&
      Array.isArray(result.value) &&
      result.value.length === 0
    ) {
      return true
    }
    this.anchor = {
      value: node.value,
      baseValue: Array.isArray(result?.value) ? result.value : toArray(params.getValue()),
    }
    if (result) {
      const wasSelected = snapshot.selected(node.value)
      this.commitValue(result.value, node, reason, event)
      this.announceSelection(node, wasSelected)
    }
    return true
  }

  private announceSelection(node: TreeNode, wasSelected: boolean) {
    this.announceEvent({
      type: wasSelected ? 'deselected' : 'selected',
      name: this.getNodeText(node),
    })
  }

  /** Selects the range from the anchor to the row at `targetIndex`. */
  private selectRange(targetIndex: number, event: Event, reason: TreeCommitReason) {
    const params = this.getParams()
    const snapshot = this.getSnapshot()
    const rows = snapshot.rows
    const target = rows[targetIndex]
    if (!target || params.readOnly || params.disabled) {
      return
    }
    if (!this.anchor) {
      this.anchor = { value: target.value, baseValue: toArray(params.getValue()) }
    }
    const anchorIndex = rows.findIndex((row) => this.matches(row.value, this.anchor!.value))
    const data = getTreeRowSelectionData(rows)
    if (params.cascade) {
      let value: readonly unknown[] = this.anchor.baseValue
      const from = Math.min(anchorIndex === -1 ? targetIndex : anchorIndex, targetIndex)
      const to = Math.max(anchorIndex === -1 ? targetIndex : anchorIndex, targetIndex)
      for (let index = from; index <= to; index += 1) {
        if (data.disabled[index]) {
          continue
        }
        value =
          toggleTreeChecked({
            model: snapshot.model,
            value,
            itemValue: rows[index].value,
            cascadeValue: params.cascadeValue,
            force: true,
          }) ?? value
      }
      this.commitValue(value.slice(), target.node, reason, event)
      return
    }
    this.commitValue(
      getListboxRangeValue({
        baseValue: this.anchor.baseValue,
        itemValues: data.itemValues,
        disabled: data.disabled,
        anchorIndex: anchorIndex === -1 ? targetIndex : anchorIndex,
        targetIndex,
        comparer: params.isItemEqualToValue,
      }),
      target.node,
      reason,
      event,
    )
  }

  private selectAll(event: Event) {
    const params = this.getParams()
    if (params.readOnly || params.disabled) {
      return
    }
    const snapshot = this.getSnapshot()
    const value = toArray(params.getValue())
    let next: unknown[]
    if (params.cascade) {
      next = toggleTreeCheckedAll({
        model: snapshot.model,
        value,
        cascadeValue: params.cascadeValue,
      })
    } else {
      const data = getTreeRowSelectionData(snapshot.rows)
      next = getListboxToggleAllValue({ value, ...data, comparer: params.isItemEqualToValue })
    }
    if (params.disallowEmptySelection && next.length === 0) {
      return
    }
    this.anchor = null
    this.commitValue(next, undefined, 'keyboard', event)
    const cleared = next.length < value.length || next.length === 0
    if (cleared) {
      this.announceEvent({ type: 'clearedAll' })
      return
    }
    const count = params.cascade
      ? (() => {
          const model = this.getSnapshot().model
          const states = getTreeCheckedStates(model, normalizeTreeCascadeValue(model, next))
          return model.nodes.filter((node) => states.get(node) === 'checked').length
        })()
      : snapshot.rows.filter((row) =>
          createTreeValueMatcher(next, params.isItemEqualToValue)(row.value),
        ).length
    this.announceEvent({ type: 'selectedAll', count })
  }

  // -------------------------------------------------------------------------------------------
  // Presses
  // -------------------------------------------------------------------------------------------

  /** A click on an item's row: focus, select or toggle, and toggle a parent with `expandOnPress`. */
  onItemClick(element: HTMLElement, rawEvent: any) {
    const event = toNativeEvent(rawEvent) as MouseEvent
    const entry = this.findRegistration(getTarget(event) ?? rawEvent.target)
    if (!entry || entry.element !== element) {
      return
    }
    if (this.isInGroup(element, getTarget(event) as Element | null)) {
      return
    }
    const params = this.getParams()
    if (params.disabled) {
      return
    }
    const node = this.findNodeIn(this.getSnapshot().model, entry.getMeta().value)
    if (!node) {
      return
    }
    if (params.focusMode !== 'virtual') {
      if (!contains(element, activeElement(ownerDocument(element)))) {
        element.focus({ preventScroll: true })
      }
    } else {
      this.setHighlighted(node.value)
    }
    if (node.disabled) {
      return
    }
    if (event.detail === 0 && isLinkElement(element) && node.children === undefined) {
      // Enter on a link leaf follows it: the click it fires selects nothing.
      return
    }
    const modifier = event.shiftKey || event.ctrlKey || event.metaKey
    if (params.multiple && event.shiftKey && this.anchor && !params.readOnly) {
      const index = this.getSnapshot().rowIndex.get(node)
      if (index != null) {
        this.selectRange(index, event, 'pointer')
      }
      return
    }
    const selected = this.selectNode(node, event, 'pointer')
    if (selected) {
      params.onItemPress?.(node.value, event)
    }
    const branch = node.children !== undefined
    if (branch && params.expandOnPress && !(params.multiple && modifier)) {
      this.toggleExpanded(node.value, 'pointer', event)
    } else if (branch && !node.selectable && !(params.multiple && modifier)) {
      this.toggleExpanded(node.value, 'pointer', event)
    }
  }

  private isInGroup(itemElement: HTMLElement, target: Element | null) {
    let node: Element | null = target
    while (node && node !== itemElement) {
      if (node.getAttribute('role') === 'group') {
        return true
      }
      node = node.parentElement
    }
    return false
  }

  /** A press on ItemToggle: toggles the expansion, never the selection. */
  onTogglePress(itemElement: HTMLElement | null, rawEvent: any) {
    const event = toNativeEvent(rawEvent)
    rawEvent.stopPropagation?.()
    const entry = itemElement ? this.registrations.get(itemElement) : undefined
    if (!entry || this.getParams().disabled) {
      return
    }
    if (this.getParams().focusMode !== 'virtual') {
      itemElement!.focus({ preventScroll: true })
    }
    this.toggleExpanded(entry.getMeta().value, 'pointer', event)
  }

  /** A press on ItemIndicator: toggles the selection or the check, as a Ctrl/Cmd click. */
  onIndicatorPress(itemElement: HTMLElement | null, rawEvent: any) {
    const event = toNativeEvent(rawEvent)
    const params = this.getParams()
    if (!params.multiple) {
      return
    }
    rawEvent.stopPropagation?.()
    const entry = itemElement ? this.registrations.get(itemElement) : undefined
    const node = entry
      ? this.findNodeIn(this.getSnapshot().model, entry.getMeta().value)
      : undefined
    if (!node) {
      return
    }
    if (params.focusMode !== 'virtual') {
      itemElement!.focus({ preventScroll: true })
    }
    this.selectNode(node, event, 'pointer')
  }

  // -------------------------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------------------------

  /** The tree's keyboard, for a key on an item (roving focus). */
  onKeyDown = (event: TreeKeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }
    const entry = this.findRegistration(event.target)
    if (!entry || isEditableTarget(event.target, entry.element)) {
      return
    }
    const node = this.findNodeIn(this.getSnapshot().model, entry.getMeta().value)
    if (node) {
      this.handleKey(event, node, false)
    }
  }

  /**
   * The keyboard of TreeSelect.Input: the navigation keys move the highlight, Left and Right act
   * on the tree only at the text's edge, Enter presses the highlighted item; printable keys type.
   * Returns whether the key was handled.
   */
  onInputKeyDown(event: TreeKeyboardEvent, input: HTMLInputElement): boolean {
    const params = this.getParams()
    const rows = this.getSnapshot().rows
    let node = this.findNodeIn(this.getSnapshot().model, this.highlightedValue)
    if (node && !this.getSnapshot().rowIndex.has(node)) {
      node = undefined
    }
    const move = getTreeKeyMove(event.key, params.orientation, params.direction)
    if (move === 'in' || move === 'out') {
      const atStart = input.selectionStart === 0 && input.selectionEnd === 0
      const atEnd =
        input.selectionStart === input.value.length && input.selectionEnd === input.value.length
      const caretKey =
        params.orientation === 'vertical' || event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      if (caretKey && input.value !== '') {
        const forward = (event.key === 'ArrowRight') !== (params.direction === 'rtl')
        if ((forward && !atEnd) || (!forward && !atStart)) {
          return false
        }
      }
    }
    if (move === 'first' || move === 'last') {
      if (input.value !== '') {
        return false
      }
    }
    if (!node) {
      if (move != null || event.key === 'Enter') {
        if (rows.length === 0 || event.key === 'Enter') {
          return false
        }
        event.preventDefault()
        const index = move === 'last' || move === 'previous' ? rows.length - 1 : 0
        this.goTo(rows, index, 'keyboard', toNativeEvent(event))
        return true
      }
      return false
    }
    if (event.key.length === 1 && event.key !== '*' && !event.ctrlKey && !event.metaKey) {
      return false
    }
    if (event.key === ' ' || event.key === '*') {
      return false
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      return false
    }
    return this.handleKey(event, node, true)
  }

  private handleKey(event: TreeKeyboardEvent, node: TreeNode, fromInput: boolean): boolean {
    const params = this.getParams()
    if (params.disabled) {
      return false
    }
    const native = toNativeEvent(event) as KeyboardEvent
    const snapshot = this.getSnapshot()
    const rows = snapshot.rows
    const from = snapshot.rowIndex.get(node) ?? -1
    const { key } = event
    const mod = event.ctrlKey || event.metaKey

    if (params.allowMove && !fromInput) {
      if (mod && key.toLowerCase() === 'x') {
        event.preventDefault()
        this.startMove(node.value)
        return true
      }
      if (mod && key.toLowerCase() === 'v' && this.moving) {
        event.preventDefault()
        const drop = getTreeKeyboardDrop(node)
        this.completeMove(drop.target, drop.position, 'keyboard', native)
        return true
      }
      if (key === 'Escape' && this.moving) {
        event.preventDefault()
        event.stopPropagation()
        this.cancelMove()
        return true
      }
    }

    if (!fromInput && isTreeExpandSiblingsKey(event)) {
      event.preventDefault()
      this.expandSiblings(node, native)
      return true
    }

    if (!fromInput && key === ' ' && this.typeahead.isTyping) {
      this.runTypeahead(event, node)
      return true
    }

    if (key === ' ' && event.shiftKey && params.multiple && !fromInput) {
      event.preventDefault()
      if (from !== -1) {
        if (!this.anchor) {
          this.anchor = { value: node.value, baseValue: toArray(params.getValue()) }
        }
        this.selectRange(from, native, 'keyboard')
      }
      return true
    }

    if (key === 'Enter' || (key === ' ' && !fromInput)) {
      const link = isLinkElement(this.getRegistration(node.value)?.element)
      if (key === 'Enter' && link && node.children === undefined) {
        return false
      }
      event.preventDefault()
      if (node.disabled) {
        return true
      }
      if (node.selectable && !params.disabled) {
        if (this.selectNode(node, native, 'keyboard')) {
          params.onItemPress?.(node.value, native)
        }
      } else if (node.children !== undefined) {
        this.toggleExpanded(node.value, 'keyboard', native)
      }
      return true
    }

    if (mod && key.toLowerCase() === 'a' && !event.altKey) {
      if (params.multiple) {
        event.preventDefault()
        this.selectAll(native)
        return true
      }
      return false
    }

    const move = getTreeKeyMove(key, params.orientation, params.direction)
    if (move != null && !event.altKey) {
      event.preventDefault()
      if (move === 'in' || move === 'out') {
        const action = getTreeKeyTarget({ move, rows, from, loop: params.loopFocus })
        if (action?.type === 'focus') {
          this.goTo(rows, action.index, 'keyboard', native)
        } else if (action?.type === 'expand') {
          this.setExpanded(action.node.value, true, 'keyboard', native)
        } else if (action?.type === 'collapse') {
          this.setExpanded(action.node.value, false, 'keyboard', native)
        }
        return true
      }
      const action = getTreeKeyTarget({ move, rows, from, loop: params.loopFocus })
      if (event.shiftKey && params.multiple && !params.readOnly && action?.type === 'focus') {
        if (!this.anchor) {
          this.anchor = { value: node.value, baseValue: toArray(params.getValue()) }
        }
        this.selectRange(action.index, native, 'keyboard')
      }
      if (action?.type === 'focus') {
        this.goTo(rows, action.index, 'keyboard', native)
      }
      return true
    }

    if (!fromInput && key.length === 1 && !mod && !event.altKey) {
      this.runTypeahead(event, node)
      return true
    }
    return false
  }

  private runTypeahead(event: TreeKeyboardEvent, node: TreeNode) {
    const snapshot = this.getSnapshot()
    this.typeaheadRows = snapshot.rows
    this.labelsList = snapshot.rows.map((row) => this.getNodeText(row.node))
    this.typeaheadIndex = snapshot.rowIndex.get(node) ?? -1
    this.typeahead.onKeyDown(event)
  }

  // -------------------------------------------------------------------------------------------
  // Moves
  // -------------------------------------------------------------------------------------------

  /** Starts a keyboard move of the selected items, else of `value` (or the focused item). */
  startMove(value?: unknown) {
    const params = this.getParams()
    if (!params.allowMove || params.disabled || params.readOnly) {
      return
    }
    const snapshot = this.getSnapshot()
    const selected = params.cascade
      ? []
      : getTreeSelectedValues(params.getValue(), params.multiple).filter((entry) =>
          this.findNodeIn(snapshot.model, entry),
        )
    const focused = value ?? this.focusedValue
    const items = selected.length > 0 ? selected : focused !== undefined ? [focused] : []
    const nodes = items
      .map((entry) => this.findNodeIn(snapshot.model, entry))
      .filter((entry): entry is TreeNode => entry != null && !entry.disabled)
    if (nodes.length === 0) {
      return
    }
    this.moving = nodes.map((entry) => entry.value)
    this.touch()
    this.announceEvent({ type: 'cut', names: nodes.map((entry) => this.getNodeText(entry)) })
  }

  /** Drops the moving items at the target; returns whether the move was reported and kept. */
  completeMove(
    target: unknown,
    position: TreeDropPosition,
    reason: TreeCommitReason = 'none',
    event?: Event,
  ): boolean {
    const params = this.getParams()
    const items = this.moving
    if (!items) {
      return false
    }
    const done = this.reportMove(
      { items: items.slice(), target: target ?? null, position },
      reason,
      event,
    )
    if (done) {
      this.moving = null
      this.touch()
    }
    return done && Boolean(params.onItemMove)
  }

  /** Cancels a pending keyboard move. */
  cancelMove() {
    if (!this.moving) {
      return
    }
    this.moving = null
    this.touch()
    this.announceEvent({ type: 'moveCanceled' })
  }

  private reportMove(details: TreeMoveDetails, reason: TreeCommitReason, event: Event | undefined) {
    const params = this.getParams()
    const model = this.getSnapshot().model
    if (!getTreeMoveValidity({ model, details, canMove: params.canMove })) {
      return false
    }
    const eventDetails = createChangeEventDetails(reason, event)
    params.onItemMove?.(details, eventDetails)
    if (eventDetails.isCanceled) {
      return false
    }
    const names = details.items.map((value) => {
      const node = this.findNodeIn(model, value)
      return node ? this.getNodeText(node) : stringifyAsLabel(value, params.itemToStringLabel)
    })
    const targetNode = details.target == null ? undefined : this.findNodeIn(model, details.target)
    this.announceEvent({
      type: 'moved',
      names,
      target: targetNode ? this.getNodeText(targetNode) : params.labels.root,
      position: details.position,
    })
    return true
  }

  private dragItems(node: TreeNode): unknown[] {
    const params = this.getParams()
    if (!params.cascade && params.multiple && this.getSnapshot().selected(node.value)) {
      const model = this.getSnapshot().model
      return toArray(params.getValue()).filter((value) => {
        const entry = this.findNodeIn(model, value)
        return entry && !entry.disabled
      })
    }
    return [node.value]
  }

  private dragging: unknown[] | null = null

  /** The drag and drop props of an item's row (`ItemContent`), while `allowMove`. */
  getContentDragProps(getItemElement: () => HTMLElement | null): Props {
    const params = this.getParams()
    if (!params.allowMove || params.disabled || params.readOnly) {
      return {}
    }
    const nodeOf = () => {
      const element = getItemElement()
      const entry = element ? this.registrations.get(element) : undefined
      return entry ? this.findNodeIn(this.getSnapshot().model, entry.getMeta().value) : undefined
    }
    return {
      draggable: true,
      onDragStart: (raw: any) => {
        const event = toNativeEvent(raw) as DragEvent
        const node = nodeOf()
        if (!node || node.disabled) {
          event.preventDefault()
          return
        }
        this.dragging = this.dragItems(node)
        const model = this.getSnapshot().model
        const text = this.dragging
          .map((value) => {
            const entry = this.findNodeIn(model, value)
            return entry ? this.getNodeText(entry) : ''
          })
          .join('\n')
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move'
          try {
            event.dataTransfer.setData('text/plain', text)
          } catch {
            // Some environments keep the data store read-only.
          }
        }
        this.moving = this.dragging
        this.touch()
      },
      onDragOver: (raw: any) => {
        const event = toNativeEvent(raw) as DragEvent
        const node = nodeOf()
        const element = raw.currentTarget as HTMLElement
        if (!node || !this.dragging) {
          return
        }
        const position = this.measureDrop(element, event, node)
        const valid = getTreeMoveValidity({
          model: this.getSnapshot().model,
          details: { items: this.dragging, target: node.value, position },
          canMove: params.canMove,
        })
        autoScrollOnDrag(element, event, 'block')
        if (!valid) {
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
        this.setDropTarget({ value: node.value, position })
        if (node.children !== undefined && !this.getSnapshot().isExpanded(node)) {
          if (!this.matches(this.dragExpandValue, node.value)) {
            this.dragExpandValue = node.value
            this.dragExpand.start(DRAG_EXPAND_DELAY, () => {
              this.dragExpandValue = undefined
              this.setExpanded(node.value, true, 'pointer', event)
            })
          }
        } else {
          this.clearDragExpand()
        }
      },
      onDragLeave: (raw: any) => {
        const element = raw.currentTarget as HTMLElement
        const related = raw.relatedTarget as Element | null
        if (related && contains(element, related)) {
          return
        }
        const node = nodeOf()
        if (node && this.dropTarget && this.matches(this.dropTarget.value, node.value)) {
          this.setDropTarget(null)
        }
        this.clearDragExpand()
      },
      onDrop: (raw: any) => {
        const event = toNativeEvent(raw) as DragEvent
        const node = nodeOf()
        const element = raw.currentTarget as HTMLElement
        const items = this.dragging
        if (!node || !items) {
          return
        }
        event.preventDefault()
        const position = this.measureDrop(element, event, node)
        this.reportMove({ items: items.slice(), target: node.value, position }, 'drop', event)
        this.endDrag()
      },
      onDragEnd: () => {
        this.endDrag()
      },
    }
  }

  private endDrag() {
    this.dragging = null
    this.clearDragExpand()
    this.dropTarget = null
    this.moving = null
    this.touch()
  }

  private clearDragExpand() {
    this.dragExpand.clear()
    this.dragExpandValue = undefined
  }

  private setDropTarget(target: { value: unknown; position: TreeDropPosition } | null) {
    const same =
      (target == null && this.dropTarget == null) ||
      (target != null &&
        this.dropTarget != null &&
        target.position === this.dropTarget.position &&
        this.matches(target.value, this.dropTarget.value))
    if (!same) {
      this.dropTarget = target
      this.touch()
    }
  }

  /**
   * The drop position from the pointer's offset along the tree's block axis: from the top in a
   * vertical tree, from the inline start (the right edge in right-to-left) in a horizontal one.
   */
  private measureDrop(element: HTMLElement, event: DragEvent, node: TreeNode): TreeDropPosition {
    const params = this.getParams()
    const rect = element.getBoundingClientRect()
    let offset: number
    let size: number
    if (params.orientation === 'horizontal') {
      size = rect.width
      offset = params.direction === 'rtl' ? rect.right - event.clientX : event.clientX - rect.left
    } else {
      size = rect.height
      offset = event.clientY - rect.top
    }
    return getTreeDropPosition({ offset, size, acceptsInside: node.children !== undefined })
  }

  // -------------------------------------------------------------------------------------------
  // Status and form
  // -------------------------------------------------------------------------------------------

  /** Registers the tree element (for focus checks). */
  setRootElement(element: HTMLElement | null) {
    this.root = element
  }

  /** Registers the status region, which announcements are written into. */
  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  private announceEvent(announcement: TreeAnnouncement) {
    const params = this.getParams()
    this.announce(getTreeAnnouncement(announcement, params.labels, params.locale))
  }

  /** Writes `text` into the status region; the same text again is made a new mutation. */
  announce(text: string) {
    this.status.announce(text)
  }

  /** The props of the status region: polite, atomic and visually hidden, always mounted. */
  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  /** Call after every render with the hidden input: watches its form's `reset` (`null` lets go). */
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
    const current = params.getValue()
    if (Object.is(current, defaultValue)) {
      return
    }
    this.anchor = null
    params.commit(defaultValue, 'none', event, { item: undefined })
  }
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function isWithin(node: TreeNode, ancestor: TreeNode) {
  for (let current: TreeNode | null = node; current; current = current.parent) {
    if (current === ancestor) {
      return true
    }
  }
  return false
}

function isLinkElement(element: HTMLElement | undefined) {
  return Boolean(element && element.tagName === 'A' && element.hasAttribute('href'))
}

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

export interface TreeRootPropsOptions {
  controller: TreeController
  id: string | undefined
  labelledBy: string | undefined
  multiple: boolean
  orientation: TreeOrientation
  disabled: boolean | undefined
  required: boolean | undefined
  /** Whether Field validates on blur. */
  validateOnBlur: boolean
  value: unknown
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
}

/** The props of the tree element: ARIA, the keyboard and Field's touched and focus. */
export function getTreeRootProps(options: TreeRootPropsOptions): Props {
  const { controller } = options
  return {
    ...getTreeAriaProps(options),
    onKeyDown: controller.onKeyDown,
    onFocus() {
      options.setFieldFocused(true)
    },
    onBlur(event: any) {
      if (!contains(event.currentTarget, event.relatedTarget)) {
        controller.onBlur(event)
        options.setFieldTouched(true)
        options.setFieldFocused(false)
        if (options.validateOnBlur) {
          options.commitValidation(options.value)
        }
      }
    },
  }
}

export interface TreeItemPropsOptions {
  controller: TreeController
  id: string | undefined
  info: TreeItemInfo
  cascade: boolean
  active: boolean
  /** The id of the item's ItemContent, which names it. */
  labelledBy: string | undefined
  /** Virtual focus (TreeSelect.Input): items never take focus. */
  virtualFocus: boolean
}

/** The props of an item: ARIA, the roving tab stop, the click and the focus. */
export function getTreeItemProps(options: TreeItemPropsOptions): Props {
  const { controller, info } = options
  return {
    ...getTreeItemAriaProps({
      id: options.id,
      level: info.level,
      posinset: info.posinset ?? 1,
      setsize: info.setsize ?? 1,
      expanded: info.branch ? info.expanded : undefined,
      selectable: info.selectable,
      cascade: options.cascade,
      selected: info.selected,
      checked: info.checked,
      disabled: info.disabled,
      busy: info.loading,
      active: options.active,
      labelledBy: options.labelledBy,
    }),
    tabIndex: options.virtualFocus ? undefined : info.tabStop ? 0 : -1,
    onClick(event: any) {
      controller.onItemClick(event.currentTarget, event)
    },
    onFocus(event: any) {
      if (event.target === event.currentTarget) {
        controller.onItemFocus(event.currentTarget)
      }
    },
  }
}

/**
 * What the root renders for forms: Listbox's hidden inputs over the value as `onValueChange`
 * reports it (with `cascade`, in the `cascadeValue` form).
 */
export function getTreeHiddenInputs(options: Parameters<typeof getListboxHiddenInputs>[0]) {
  return getListboxHiddenInputs(options)
}

/** The event details of a value change, with the item and, under `cascade`, what changed. */
export function createTreeChangeDetails(
  reason: TreeCommitReason,
  event: Event,
  extra: TreeValueChangeExtra,
  /** TreeSelect reports a press as Select does: `item-press`. */
  pressReason?: string,
) {
  const resolved =
    pressReason && (reason === 'pointer' || reason === 'keyboard') ? pressReason : toReason(reason)
  const details = createChangeEventDetails(resolved as any, event, undefined, { item: extra.item })
  if (extra.changed) {
    ;(details as any).changed = extra.changed
  }
  return details
}

/** The event details of an expansion change: `item` and `open`, or `items`. */
export function createTreeExpandedChangeDetails(
  reason: TreeCommitReason,
  event: Event | undefined,
  extra: TreeExpandedChangeExtra,
) {
  return createChangeEventDetails(toReason(reason), event, undefined, extra)
}

function toReason(reason: TreeCommitReason) {
  switch (reason) {
    case 'pointer':
      return REASONS.pointer
    case 'keyboard':
      return REASONS.keyboard
    case 'drop':
      return REASONS.drop
    default:
      return REASONS.none
  }
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

const NAME_WARNING =
  'A Tree has no accessible name. Add `aria-label` or `aria-labelledby` to <Tree.Root>, ' +
  'or render it inside <Field.Root> with a <Field.Label>, so screen readers can announce it.'

/**
 * The development warning for a tree without an accessible name. A Field.Label registers its id
 * after the first commit, so the warning waits a tick and is dropped if a name shows up.
 */
export class TreeNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the tree (label id, legend id, aria-*). */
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

/** The development warnings of the root's props: `cascade` without `multiple`, `virtualized` without `items`. */
export function checkTreeProps(options: {
  cascade: boolean
  multiple: boolean
  virtualized: boolean
  items: readonly unknown[] | undefined
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.cascade && !options.multiple) {
    warn(
      '<Tree.Root cascade> has no effect without `multiple`. ' +
        'Checking an item checks its descendants only in a multiple tree, so add `multiple`.',
    )
  }
  if (options.virtualized && !options.items) {
    warn(
      '<Tree.Root virtualized> needs `items`. Without them the tree cannot navigate to ' +
        'rows that are not mounted; pass every item as `items` with `getItemChildren`.',
    )
  }
}

/**
 * The development warnings of a mounted item: its element must sit directly in the tree or in a
 * group (a wrapper hides it from the tree's structure), and its value must be unique.
 */
export function checkTreeItem(options: {
  element: HTMLElement
  value: unknown
  controller: TreeController
  isItemEqualToValue: ItemEqualityComparer
  /** Rendered by a Virtualizer, whose wrappers are presentational. */
  virtualized?: boolean | undefined
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  const { element } = options
  const parent = element.parentElement
  const role = parent?.getAttribute('role')
  if (!options.virtualized && parent && role !== 'tree' && role !== 'group') {
    warn(
      'A <Tree.Item> is not a direct child of <Tree.Root> or <Tree.Group>. Assistive ' +
        'technology reads a tree from its structure, so an element between them hides the item. ' +
        'Remove the wrapper, or give it `role="none"` and move the item up.',
    )
  }
  const doc = ownerDocument(element)
  const tree = element.closest('[role="tree"]')
  if (!tree || !doc) {
    return
  }
  let count = 0
  for (const registration of options.controller.getRegisteredValues()) {
    if (compareItemEquality(registration, options.value, options.isItemEqualToValue)) {
      count += 1
    }
  }
  if (count > 1) {
    warn(
      'Two <Tree.Item>s have the same `value`. The tree finds items by value, so ' +
        'selection, expansion and focus act on the wrong one. Give each item a unique `value`.',
    )
  }
}

/** The development warning for a Group outside an Item. */
export function checkTreeGroup(hasItem: boolean) {
  if (process.env.NODE_ENV === 'production' || hasItem) {
    return
  }
  warn(
    '<Tree.Group> must be placed inside a <Tree.Item>. A group holds the children of ' +
      'one item; render it inside the item it belongs to.',
  )
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------

type TreeReason = typeof REASONS.pointer | typeof REASONS.keyboard | typeof REASONS.none
type TreeFilterGetter = NonNullable<TreeControllerParams['getFilter']>
export type TreeActionsRef =
  | { current: TreeActions | null }
  | ((value: TreeActions | null) => void)
  | null
  | undefined

export interface TreeActions {
  startMove(): void
  completeMove(target: unknown, position: TreeDropPosition): boolean
  cancelMove(): void
}
export const treeOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown, TreeReason>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard, REASONS.none],
  }),
  multiple: /* @__PURE__ */ opt.boolean({ default: false }),
  cascade: /* @__PURE__ */ opt.boolean({ default: false }),
  cascadeValue: /* @__PURE__ */ opt.enum(['all', 'parents', 'leaves'] as const, {
    default: 'all',
  }),
  selectable: /* @__PURE__ */ opt.boolean({ default: true }),
  disallowEmptySelection: /* @__PURE__ */ opt.boolean({ default: false }),
  expanded: /* @__PURE__ */ opt.value<readonly unknown[], TreeReason>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard, REASONS.none],
  }),
  expandOnPress: /* @__PURE__ */ opt.boolean({ default: true }),
  loadChildren: /* @__PURE__ */ opt.callback<NonNullable<TreeControllerParams['loadChildren']>>(),
  onLoadChildrenError: /* @__PURE__ */ opt.callback<(item: any, error: unknown) => void>(),
  items: /* @__PURE__ */ opt.value<readonly unknown[]>(),
  getItemChildren:
    /* @__PURE__ */ opt.callback<(item: any) => readonly unknown[] | null | undefined>(),
  virtualized: /* @__PURE__ */ opt.boolean({ default: false }),
  onItemHighlighted:
    /* @__PURE__ */ opt.callback<(item: unknown, eventDetails: TreeHighlightDetails) => void>(),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>(),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any) => boolean>(),
  highlightedValue: /* @__PURE__ */ opt.value<unknown>(),
  onHighlightChange: /* @__PURE__ */ opt.callback<(value: unknown) => void>(),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal'] as const, {
    default: 'vertical',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: false }),
  allowMove: /* @__PURE__ */ opt.boolean({ default: false }),
  canMove: /* @__PURE__ */ opt.callback<(details: TreeMoveDetails) => boolean>(),
  onItemMove:
    /* @__PURE__ */ opt.callback<
      (details: TreeMoveDetails, eventDetails: ChangeEventDetails<TreeCommitReason>) => void
    >(),
  actionsRef: /* @__PURE__ */ opt.value<TreeActionsRef>(),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  name: /* @__PURE__ */ opt.string(),
  form: /* @__PURE__ */ opt.string(),
  inputRef: /* @__PURE__ */ opt.value<unknown>(),
  labels: /* @__PURE__ */ opt.value<Partial<TreeLabels> | undefined>(),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
  /** TreeSelect's tree: not a Field control, no `aria-required`, its own press reason. */
  embedded: /* @__PURE__ */ opt.boolean({ internal: true }),
  focusMode: /* @__PURE__ */ opt.enum(['roving', 'virtual'] as const, {
    default: 'roving',
    internal: true,
  }),
  getFilter: /* @__PURE__ */ opt.callback<TreeFilterGetter>({ internal: true }),
  /** What `getFilter` reads (TreeSelect.Input's query), so the items render again on a change. */
  query: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
  modelScope: /* @__PURE__ */ opt.enum(['all', 'open'] as const, {
    default: 'all',
    internal: true,
  }),
  isItemBranch: /* @__PURE__ */ opt.callback<(item: any) => boolean>({ internal: true }),
  onItemPress: /* @__PURE__ */ opt.callback<(value: unknown, event: Event) => void>({
    internal: true,
  }),
  pressReason: /* @__PURE__ */ opt.string({ internal: true }),
  /** Whether the tree shows nothing, when the renderer knows better (JSON Tree View's search). */
  empty: /* @__PURE__ */ opt.value<boolean | undefined>({ internal: true }),
})

export type TreeOptions = ResolvedOptions<typeof treeOptions>

/** An Item as the parts inside it read it: its key, value, depth from the enclosing items, and own `active`. */
export interface TreeItemRow {
  readonly key: string
  readonly value: unknown
  readonly level: number
  readonly active: boolean
  /** The id of the Item's ItemContent, which names the item. */
  readonly contentId: string
}

/** The elements of the parts inside the items, by the Item's key. */
export interface TreeParts {
  readonly items: Map<string, HTMLElement>
  readonly texts: Map<string, HTMLElement>
  readonly contents: Map<string, HTMLElement>
  readonly groups: Map<string, number>
}

/** The instance's controller, made with the state so the server renders from the options. */
export interface TreeBox {
  controller: TreeController | undefined
  view: () => { state: TreeView; options: TreeOptions }
  live: boolean
  parts: TreeParts
  registry: VirtualizerRegistry | undefined
  commit: TreeControllerParams['commit'] | undefined
  commitExpanded: TreeControllerParams['commitExpanded'] | undefined
  bump: (() => void) | undefined
  /** `bump` once per microtask: a mount registers every item, each a change of the registry. */
  bumpItems?: (() => void) | undefined
  /** Raises a `bumpItems` still queued now: the Root or a Group bound after the items inside it. */
  flushItems?: (() => void) | undefined
  /** The initial `defaultValue`, which a form reset restores. */
  defaultValue: unknown
  /** The tree's options when another primitive derives them from its own (JSON Tree View). */
  adapt?: ((state: TreeView, options: any) => TreeOptions) | undefined
  /** The expanded values while `expanded` and `defaultExpanded` are both unset. */
  defaultExpanded?: (() => readonly unknown[]) | undefined
}

/** The state as the attributes read it. */
export interface TreeView {
  readonly value: unknown
  readonly expanded: readonly unknown[] | undefined
  readonly field: FieldState
  /** Raised each time the controller's state or the mounted parts change. */
  readonly revision: number
  /** Whether the Root is bound: before it, the tree is never empty (the server's markup). */
  readonly mounted: boolean
  /**
   * Whether an enabled Virtualizer is registered with the tree; a `virtualized` tree counts one from
   * the start, so the server renders its first rows.
   */
  readonly hostActive: boolean
  readonly box: TreeBox
}

export interface TreeApi {
  readonly controller: TreeController
  /** The tree's Virtualizer registry, which a renderer's Virtualizer host channel shares. */
  readonly virtualizer: VirtualizerRegistry
  attachRoot(element: HTMLElement, part: PartContext): () => void
  /** A Group rendered for the item of `key` (mounted or not); returns the release. */
  registerGroup(key: string): () => void
  /** Reports a new value with the caller's details (TreeSelect.Clear); whether it was applied. */
  setValue(value: unknown, details: { reason: string; event: Event; isCanceled: boolean }): boolean
}

const NO_VALUES: readonly unknown[] = []
const comparerOf = (options: TreeOptions) => options.isItemEqualToValue ?? defaultItemEquality
/** The value as the parts read it: `null`, or an empty list when multiple, while unset. */
export const treeValueOf = (state: TreeView, options: TreeOptions) =>
  state.value ?? (options.multiple ? NO_VALUES : null)
const cascadeOf = (options: TreeOptions) => options.cascade && options.multiple
/** Whether the tree, or its Field, is disabled. */
export const isTreeDisabled = (state: TreeView, options: TreeOptions) =>
  Boolean(state.field.disabled || options.disabled)
const isVirtualized = (state: TreeView, options: TreeOptions) =>
  options.virtualized || state.hostActive

const treeLabelCache = new WeakMap<object, TreeLabels>()
const DEFAULT_TREE_LABELS = /* @__PURE__ */ getTreeLabels(undefined)
const treeLabelsOf = (options: TreeOptions) => {
  const { labels } = options
  if (!labels) return DEFAULT_TREE_LABELS
  let merged = treeLabelCache.get(labels)
  if (!merged) treeLabelCache.set(labels, (merged = getTreeLabels(labels)))
  return merged
}

function treeParamsOf(box: TreeBox): TreeControllerParams {
  const { state, options } = box.view()
  return {
    multiple: options.multiple,
    cascade: cascadeOf(options),
    cascadeValue: options.cascadeValue,
    selectable: options.selectable,
    disallowEmptySelection: options.disallowEmptySelection,
    expandOnPress: options.expandOnPress,
    readOnly: options.readOnly,
    disabled: isTreeDisabled(state, options),
    orientation: options.orientation,
    loopFocus: options.loopFocus,
    direction: options.direction,
    allowMove: options.allowMove,
    isItemEqualToValue: comparerOf(options),
    items: options.items,
    getItemChildren: options.getItemChildren,
    modelScope: options.modelScope,
    isItemBranch: options.isItemBranch,
    virtualized: isVirtualized(state, options),
    itemToStringLabel: options.itemToStringLabel,
    isItemDisabled: options.isItemDisabled,
    focusMode: options.focusMode,
    getFilter: options.getFilter,
    labels: treeLabelsOf(options),
    defaultValue: box.defaultValue,
    loadChildren: options.loadChildren,
    onLoadChildrenError: options.onLoadChildrenError,
    canMove: options.canMove,
    onItemMove: options.onItemMove,
    onItemHighlighted: box.registry
      ? withVirtualizerHighlight(box.registry, options.onItemHighlighted)
      : options.onItemHighlighted,
    onHighlightChange: options.onHighlightChange,
    getValue: () => {
      const current = box.view()
      return treeValueOf(current.state, current.options)
    },
    getExpanded: () => expandedOf(box.view().state),
    commit: (next, reason, event, extra) => box.commit?.(next, reason, event, extra),
    commitExpanded: (next, reason, event, extra) =>
      box.commitExpanded?.(next, reason, event, extra) ?? false,
    onItemPress: options.onItemPress,
    onStateChange: () => box.bump?.(),
    onItemsChange: () => (box.bumpItems ?? box.bump)?.(),
  }
}

/** The values expanded now: `defaultExpanded`'s fallback while the key is unset. */
const expandedOf = (state: TreeView) => state.expanded ?? state.box.defaultExpanded?.() ?? NO_VALUES

/** The options the tree's runtime reads: the instance's, or those its box derives. */
export const treeOptionsOf = (state: TreeView, options: TreeOptions) =>
  state.box.adapt ? state.box.adapt(state, options) : options

/**
 * The instance's controller, made with its state so the server renders its first state too. Reads
 * what the controller's answers depend on, so a part re-renders when one changes.
 */
export function treeControllerOf(state: TreeView, given: TreeOptions) {
  const options = treeOptionsOf(state, given)
  void [state.revision, state.value, state.expanded, state.hostActive, state.mounted]
  void [state.field.disabled, options.multiple, options.cascade, options.cascadeValue]
  void [options.selectable, options.disabled, options.readOnly, options.isItemEqualToValue]
  void [options.items, options.getItemChildren, options.virtualized, options.allowMove]
  void [options.isItemDisabled, options.query, options.focusMode, options.getFilter]
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new TreeController(() => treeParamsOf(box))
  return box.controller
}

const NO_TREE_ROW: TreeItemRow = {
  key: '',
  value: undefined,
  level: 1,
  active: false,
  contentId: '',
}

function treeInfoOf(state: TreeView, options: TreeOptions, row: TreeItemRow | undefined) {
  const current = row ?? NO_TREE_ROW
  return treeControllerOf(state, options).getItemInfo(current.value, current.level)
}

/** What an item and the parts inside it render: the controller's answer for the item's value. */
export const getTreeRowInfo = treeInfoOf

/** The state of an item, as the Item and ItemContent read it. */
export function getTreeRowState(
  state: TreeView,
  options: TreeOptions,
  row: TreeItemRow | undefined,
) {
  const info = treeInfoOf(state, options, row)
  return getTreeItemState({
    expanded: info.expanded,
    leaf: !info.branch,
    level: info.level,
    selected: info.selected,
    checked: info.checked,
    cascade: cascadeOf(options),
    disabled: info.disabled,
    highlighted: info.highlighted,
    active: Boolean(row?.active),
    loading: info.loading,
    loadError: info.loadError,
    match: info.match,
    moving: info.moving,
    dropTarget: info.dropTarget,
  })
}

const treeFlag = (value: unknown) => (value ? '' : undefined)
const treeAria = (value: unknown) => (value ? 'true' : undefined)

const isTreeEmpty = (state: TreeView, options: TreeOptions) =>
  options.empty ?? treeControllerOf(state, options).isEmpty(state.mounted)

const setActionsRef = (ref: TreeActionsRef, value: TreeActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

export function createTreeApi(context: Context<any, any>): TreeApi {
  const { instance } = context
  const state = () => context.state as TreeView
  const options = () => treeOptionsOf(state(), context.options as TreeOptions)
  const box = state().box
  const virtualizer = (box.registry ??= createVirtualizerRegistry())
  box.view = () => ({ state: state(), options: options() })
  box.live = true
  // While the focus of an unmounted item is pending, the items the same commit unmounts
  // unregister first: the controller resolves it after the commit and notifies again.
  box.bump = () => {
    if (!box.controller?.removalPending) context.set('revision', state().revision + 1)
  }
  let itemsQueued = false
  box.flushItems = () => {
    if (!itemsQueued) return
    itemsQueued = false
    if (!instance.destroyed) box.bump?.()
  }
  box.bumpItems = () => {
    if (itemsQueued) return
    itemsQueued = true
    queueMicrotask(() => box.flushItems?.())
  }
  const change = context.change as (key: string, value: unknown, init: object) => unknown
  box.commit = (next, reason, event, extra) => {
    const details = createTreeChangeDetails(reason, event, extra, options().pressReason)
    change('value', next, { reason: details.reason, event, shared: details })
  }
  box.commitExpanded = (next, reason, event, extra) => {
    const details = createTreeExpandedChangeDetails(reason, event, extra)
    change('expanded', next, { reason: details.reason, event, shared: details })
    return !details.isCanceled
  }
  const controller = treeControllerOf(state(), options())
  // The form's `reset` is heard for the instance's life: TreeSelect's tree unbinds with its popup.
  context.own(() => controller.syncForm(null))
  const syncHost = () => context.set('hostActive', virtualizer.isActive())
  context.own(virtualizer.subscribe(syncHost))
  if (virtualizer.isActive()) syncHost()
  const actions: TreeActions = {
    startMove: () => controller.startMove(),
    completeMove: (target, position) => controller.completeMove(target, position),
    cancelMove: () => controller.cancelMove(),
  }
  return {
    controller,
    virtualizer,
    setValue(next, details) {
      change('value', next, { reason: details.reason, event: details.event, shared: details })
      return !details.isCanceled
    },
    registerGroup(key) {
      const changeCount = (delta: number) => {
        const count = (box.parts.groups.get(key) ?? 0) + delta
        if (count > 0) box.parts.groups.set(key, count)
        else box.parts.groups.delete(key)
        controller.itemChanged()
      }
      changeCount(1)
      return () => changeCount(-1)
    },
    attachRoot(element) {
      controller.setRootElement(element)
      context.set('mounted', true)
      let highlighted = options().highlightedValue
      controller.highlightValue(highlighted)
      let ref = options().actionsRef
      setActionsRef(ref, actions)
      let checked: unknown[] = []
      const check = () => {
        const current = options()
        const next = [
          current.cascade,
          current.multiple,
          isVirtualized(state(), current),
          current.items,
        ]
        if (next.every((entry, index) => Object.is(entry, checked[index]))) return
        checked = next
        checkTreeProps({
          cascade: current.cascade,
          multiple: current.multiple,
          virtualized: next[2] as boolean,
          items: current.items,
        })
      }
      check()
      // React binds the Root after its items, in the same commit: their change renders in it.
      box.flushItems?.()
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const current = view.options as TreeOptions
        void [current.cascade, current.multiple, current.virtualized, current.items]
        void view.state.hostActive
        queueMicrotask(() => instance.destroyed || check())
        if (!Object.is(current.highlightedValue, highlighted)) {
          highlighted = current.highlightedValue
          // Items register while the tree commits; the move waits for them.
          queueMicrotask(() => instance.destroyed || controller.highlightValue(highlighted))
        }
        if (current.actionsRef !== ref) {
          setActionsRef(ref, null)
          ref = current.actionsRef
          setActionsRef(ref, actions)
        }
      })
      return () => {
        stop()
        setActionsRef(ref, null)
        controller.setRootElement(null)
        controller.dispose()
      }
    },
  }
}

const treeApis = new WeakMap<AnyInstance, TreeApi>()
const treeApiOf = (part: { api: unknown }) => part.api as TreeApi

type TreeField = Pick<FieldLike, 'setTouched' | 'setFocused' | 'validationMode' | 'validation'>

function treeHiddenOf(instance: AnyInstance, value: unknown) {
  const state = instance.state as unknown as TreeView
  const options = instance.options as unknown as TreeOptions
  return getTreeHiddenInputs({
    value: cascadeOf(options) ? treeControllerOf(state, options).getFormValue() : value,
    multiple: options.multiple,
    name: undefined,
    id: undefined,
    required: options.required,
    itemToStringValue: options.itemToStringValue,
  })
}

function treeFieldKind(instance: AnyInstance): GroupFieldKind {
  const state = () => instance.state as unknown as TreeView
  const options = () => instance.options as unknown as TreeOptions
  return {
    value: () => treeValueOf(state(), options()),
    registration: (_, __, disabled) => ({ enabled: !disabled, name: options().name }),
    formValue: (value) => treeHiddenOf(instance, value).fieldValue,
    filled: (value) => isTreeFilled(value, options().multiple),
    dirty: (value, initialValue) => isTreeDirty(value, initialValue, comparerOf(options())),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? options().name,
    control: () => {
      const { box } = state()
      return box.controller?.getTabStopElement() ?? null
    },
  }
}

/** A Tree's side of its Field (`GroupFieldLink`): the tree is the Field's control. */
export class TreeFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, treeFieldKind(instance))
  }
}

/** Keeps the element of a part placed in an item by the Item's key. */
function keepTreePart(map: Map<string, HTMLElement>, owner: string, element: HTMLElement) {
  map.set(owner, element)
  return () => {
    if (map.get(owner) === element) map.delete(owner)
  }
}

const TREE_DRAG_HANDLERS: Record<string, string> = {
  dragstart: 'onDragStart',
  dragend: 'onDragEnd',
  dragover: 'onDragOver',
  dragleave: 'onDragLeave',
  drop: 'onDrop',
}

const TREE_STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

const treeKeyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })
const treeRowProp = () => /* @__PURE__ */ opt.value<TreeItemRow | undefined>({ internal: true })

type RowPartProps = { row?: TreeItemRow | undefined }
type TreeItemPartProps = {
  key?: unknown
  value?: unknown
  label?: string | undefined
  disabled?: boolean | undefined
  selectable?: boolean | undefined
  expandable?: boolean | undefined
  active?: boolean | undefined
  index?: number | undefined
  parent?: unknown
  level?: number | undefined
  contentId?: string | undefined
  virtual?: boolean | undefined
}

const itemRowOf = (props: TreeItemPartProps): TreeItemRow => ({
  key: String(props.key ?? ''),
  value: props.value ?? null,
  level: props.level ?? 1,
  active: props.active ?? false,
  contentId: props.contentId ?? '',
})
const partRowOf = (props: RowPartProps) => props.row

const ITEM_FLAGS = [
  'expanded',
  'selected',
  'checked',
  'indeterminate',
  'disabled',
  'highlighted',
  'active',
  'loading',
  'leaf',
  'match',
  'moving',
] as const

/** The data attributes of an item's state, which ItemContent shares. */
const itemStateAttrs = (rowOf: (props: any) => TreeItemRow | undefined) => {
  const attrs: Record<string, (state: any, options: any, props: any) => string | undefined> = {}
  for (const key of ITEM_FLAGS) {
    attrs[`data-${key}`] = (state, options, props) =>
      treeFlag(getTreeRowState(state, options, rowOf(props))[key])
  }
  attrs['data-load-error'] = (state, options, props) =>
    treeFlag(treeInfoOf(state, options, rowOf(props)).loadError)
  attrs['data-level'] = (state, options, props) =>
    String(treeInfoOf(state, options, rowOf(props)).level)
  attrs['data-drop-target'] = (state, options, props) =>
    treeInfoOf(state, options, rowOf(props)).dropTarget ?? undefined
  return attrs
}

const itemElementOf = (part: PartContext) => {
  const row = partRowOf(part.props as RowPartProps)
  return row ? ((part.state as TreeView).box.parts.items.get(row.key) ?? null) : null
}

/** The slots of a tree, which Tree, TreeSelect's tree and JSON Tree View share. */
export const treeSlots = (slot: any) => ({
  root: slot({
    attrs: {
      role: 'tree',
      // The tree's `id` is the author's.
      id: () => undefined,
      'aria-multiselectable': (_: TreeView, options: TreeOptions) => treeAria(options.multiple),
      'aria-orientation': (_: TreeView, options: TreeOptions) => options.orientation,
      'aria-disabled': (state: TreeView, options: TreeOptions) =>
        treeAria(isTreeDisabled(state, options)),
      'aria-required': (_: TreeView, options: TreeOptions) =>
        treeAria(options.required && !options.embedded),
      'data-disabled': (state: TreeView, options: TreeOptions) =>
        treeFlag(isTreeDisabled(state, options)),
      'data-readonly': (_: TreeView, options: TreeOptions) => treeFlag(options.readOnly),
      'data-required': (_: TreeView, options: TreeOptions) => treeFlag(options.required),
      'data-multiple': (_: TreeView, options: TreeOptions) => treeFlag(options.multiple),
      'data-cascade': (_: TreeView, options: TreeOptions) => treeFlag(cascadeOf(options)),
      'data-orientation': (_: TreeView, options: TreeOptions) => options.orientation,
      'data-empty': (state: TreeView, options: TreeOptions) =>
        treeFlag(isTreeEmpty(state, options)),
      'data-moving': (state: TreeView, options: TreeOptions) =>
        treeFlag(treeControllerOf(state, options).isMoving()),
    },
    on: {
      keydown: (event: Event, part: PartContext) =>
        treeApiOf(part).controller.onKeyDown(eventAt(event, part.el) as never),
      focusin(_: Event, { api, options }: PartContext) {
        if (!(options as TreeOptions).embedded) {
          ;((api as any).fieldScope() as TreeField | undefined)?.setFocused(true)
        }
      },
      focusout(event: FocusEvent, part: PartContext) {
        const { el, api } = part
        if (contains(el, event.relatedTarget as Element | null)) return
        treeApiOf(part).controller.onBlur(eventAt(event, el) as never)
        // An embedded tree (TreeSelect's) is not its Field's control: the Trigger is.
        if ((part.options as TreeOptions).embedded) return
        const field = (api as any).fieldScope() as TreeField | undefined
        field?.setTouched(true)
        field?.setFocused(false)
        if (field?.validationMode === 'onBlur') {
          field.validation.commit(treeValueOf(part.state as TreeView, part.options as TreeOptions))
        }
      },
    },
    bind: (el: Element, part: PartContext) => treeApiOf(part).attachRoot(el as HTMLElement, part),
    state: (state: TreeView, options: TreeOptions) => ({
      disabled: isTreeDisabled(state, options),
      readOnly: options.readOnly,
      required: options.required,
      multiple: options.multiple,
      cascade: cascadeOf(options),
      orientation: options.orientation,
      empty: isTreeEmpty(state, options),
      moving: treeControllerOf(state, options).isMoving(),
    }),
  }),
  item: slot({
    props: {
      key: treeKeyProp(),
      value: /* @__PURE__ */ opt.value<unknown>(),
      label: /* @__PURE__ */ opt.string(),
      disabled: /* @__PURE__ */ opt.boolean({ default: false }),
      selectable: /* @__PURE__ */ opt.boolean(),
      expandable: /* @__PURE__ */ opt.boolean({ default: false }),
      active: /* @__PURE__ */ opt.boolean({ default: false }),
      index: /* @__PURE__ */ opt.number(),
      /** The enclosing Item's value, from the renderer (`null` at the top level). */
      parent: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
      /** The depth from the enclosing Items, from the renderer. */
      level: /* @__PURE__ */ opt.number({ internal: true }),
      contentId: /* @__PURE__ */ opt.string({ internal: true }),
      /** Rendered by a Virtualizer, whose wrappers are presentational. */
      virtual: /* @__PURE__ */ opt.boolean({ internal: true }),
    },
    attrs: {
      id: (_: TreeView, __: TreeOptions, props: TreeItemPartProps) =>
        `base-ui-${String(props.key)}`,
      role: 'treeitem',
      'aria-level': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        String(treeInfoOf(state, options, itemRowOf(props)).level),
      'aria-posinset': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        String(treeInfoOf(state, options, itemRowOf(props)).posinset ?? 1),
      'aria-setsize': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        String(treeInfoOf(state, options, itemRowOf(props)).setsize ?? 1),
      'aria-expanded': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) => {
        const info = treeInfoOf(state, options, itemRowOf(props))
        return info.branch ? String(info.expanded) : undefined
      },
      'aria-selected': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) => {
        const info = treeInfoOf(state, options, itemRowOf(props))
        return info.selectable && !cascadeOf(options) ? String(info.selected) : undefined
      },
      'aria-checked': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) => {
        const info = treeInfoOf(state, options, itemRowOf(props))
        if (!info.selectable || !cascadeOf(options)) return undefined
        return info.checked === 'mixed' ? 'mixed' : String(info.checked === 'checked')
      },
      'aria-disabled': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        treeAria(treeInfoOf(state, options, itemRowOf(props)).disabled),
      'aria-busy': (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        treeAria(treeInfoOf(state, options, itemRowOf(props)).loading),
      'aria-current': (_: TreeView, __: TreeOptions, props: TreeItemPartProps) =>
        props.active ? 'page' : undefined,
      'aria-labelledby': (_: TreeView, __: TreeOptions, props: TreeItemPartProps) =>
        props.contentId || undefined,
      tabindex: (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        treeOptionsOf(state, options).focusMode === 'virtual'
          ? undefined
          : treeInfoOf(state, options, itemRowOf(props)).tabStop
            ? '0'
            : '-1',
      hidden: (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
        treeFlag(treeInfoOf(state, options, itemRowOf(props)).hidden),
      ...itemStateAttrs(itemRowOf),
    },
    on: {
      click: (event: Event, part: PartContext) =>
        treeApiOf(part).controller.onItemClick(part.el as HTMLElement, eventAt(event, part.el)),
      focusin: (event: Event, part: PartContext) => {
        if (event.target === part.el) treeApiOf(part).controller.onItemFocus(part.el as HTMLElement)
      },
    },
    bind: (el: Element, part: PartContext) => {
      const element = el as HTMLElement
      const { controller } = treeApiOf(part)
      const { box } = part.state as TreeView
      const props = () => part.props as TreeItemPartProps
      const key = String(props().key)
      const meta = (): TreeItemMeta => {
        const current = props()
        return {
          value: current.value ?? null,
          parent: current.parent ?? null,
          disabled: current.disabled ?? false,
          selectable: current.selectable,
          expandable: current.expandable ?? false,
          hasGroup: Boolean(box.parts.groups.get(key)),
          active: current.active ?? false,
          index: current.index,
          label: current.label,
          getText: () =>
            box.parts.texts.get(key)?.textContent ?? box.parts.contents.get(key)?.textContent ?? '',
        }
      }
      box.parts.items.set(key, element)
      const unregister = controller.registerItem(element, meta)
      const signature = () => {
        const current = props()
        return [
          current.value,
          current.parent,
          current.disabled,
          current.selectable,
          current.expandable,
          current.active,
          current.index,
          current.label,
        ]
      }
      let last = signature()
      const check = () =>
        checkTreeItem({
          element,
          value: props().value ?? null,
          controller,
          isItemEqualToValue: comparerOf(part.options as TreeOptions),
          virtualized: Boolean(props().virtual),
        })
      queueMicrotask(() => {
        if (box.parts.items.get(key) === element) check()
      })
      const stop = part.watchProps?.(() => {
        const next = signature()
        if (!next.every((entry, index) => Object.is(entry, last[index]))) {
          const valueChanged = !Object.is(next[0], last[0])
          last = next
          controller.itemChanged()
          if (valueChanged) check()
        }
      })
      return () => {
        stop?.()
        unregister()
        if (box.parts.items.get(key) === element) box.parts.items.delete(key)
      }
    },
    state: (state: TreeView, options: TreeOptions, props: TreeItemPartProps) =>
      getTreeRowState(state, options, itemRowOf(props)),
  }),
  itemContent: slot({
    props: { key: treeKeyProp(), row: treeRowProp() },
    attrs: {
      id: (_: TreeView, __: TreeOptions, props: RowPartProps) => props.row?.contentId || undefined,
      style: (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        `--tree-item-level:${treeInfoOf(state, options, props.row).level}`,
      draggable: (state: TreeView, options: TreeOptions) =>
        options.allowMove && !isTreeDisabled(state, options) && !options.readOnly
          ? 'true'
          : undefined,
      ...itemStateAttrs(partRowOf),
    },
    on: Object.fromEntries(
      Object.keys(TREE_DRAG_HANDLERS).map((type) => [
        type,
        (event: Event, part: PartContext) => {
          const handlers = treeApiOf(part).controller.getContentDragProps(() => itemElementOf(part))
          const handler = handlers[TREE_DRAG_HANDLERS[type]]
          if (typeof handler === 'function') handler(eventAt(event, part.el))
        },
      ]),
    ),
    bind: (el: Element, part: PartContext) => {
      const row = partRowOf(part.props as RowPartProps)
      if (!row) return undefined
      return keepTreePart((part.state as TreeView).box.parts.contents, row.key, el as HTMLElement)
    },
    state: (state: TreeView, options: TreeOptions, props: RowPartProps) =>
      getTreeRowState(state, options, props.row),
  }),
  itemText: slot({
    props: { key: treeKeyProp(), row: treeRowProp() },
    bind: (el: Element, part: PartContext) => {
      const row = partRowOf(part.props as RowPartProps)
      if (!row) return undefined
      return keepTreePart((part.state as TreeView).box.parts.texts, row.key, el as HTMLElement)
    },
  }),
  itemToggle: slot({
    props: {
      key: treeKeyProp(),
      row: treeRowProp(),
      keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
    },
    attrs: {
      'aria-hidden': 'true',
      'data-expanded': (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        treeFlag(treeInfoOf(state, options, props.row).expanded),
      'data-leaf': (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        treeFlag(!treeInfoOf(state, options, props.row).branch),
      'data-loading': (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        treeFlag(treeInfoOf(state, options, props.row).loading),
    },
    on: {
      click: (event: Event, part: PartContext) => {
        const info = treeInfoOf(
          part.state as TreeView,
          part.options as TreeOptions,
          partRowOf(part.props as RowPartProps),
        )
        if (!info.branch) return
        treeApiOf(part).controller.onTogglePress(itemElementOf(part), eventAt(event, part.el))
      },
    },
    present: (
      state: TreeView,
      options: TreeOptions,
      props: RowPartProps & { keepMounted?: boolean },
    ) => Boolean(props.keepMounted) || treeInfoOf(state, options, props.row).branch,
    state: (state: TreeView, options: TreeOptions, props: RowPartProps) => {
      const info = treeInfoOf(state, options, props.row)
      return { expanded: info.expanded, leaf: !info.branch, loading: info.loading }
    },
  }),
  itemIndicator: slot({
    props: {
      key: treeKeyProp(),
      row: treeRowProp(),
      keepMounted: /* @__PURE__ */ opt.boolean({
        default: false,
      }),
      transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
        internal: true,
      }),
    },
    attrs: {
      'aria-hidden': 'true',
      'data-selected': (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        treeFlag(getTreeRowState(state, options, props.row).selected),
      'data-checked': (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        treeFlag(getTreeRowState(state, options, props.row).checked),
      'data-indeterminate': (state: TreeView, options: TreeOptions, props: RowPartProps) =>
        treeFlag(getTreeRowState(state, options, props.row).indeterminate),
      'data-starting-style': (_: TreeView, __: TreeOptions, props: { transitionStatus?: string }) =>
        treeFlag(props.transitionStatus === 'starting'),
      'data-ending-style': (_: TreeView, __: TreeOptions, props: { transitionStatus?: string }) =>
        treeFlag(props.transitionStatus === 'ending'),
    },
    on: {
      click: (event: Event, part: PartContext) =>
        treeApiOf(part).controller.onIndicatorPress(itemElementOf(part), eventAt(event, part.el)),
    },
    present: (
      state: TreeView,
      options: TreeOptions,
      props: RowPartProps & { keepMounted?: boolean },
    ) => Boolean(props.keepMounted) || isTreeRowOn(state, options, props.row),
    state: (
      state: TreeView,
      options: TreeOptions,
      props: RowPartProps & { transitionStatus?: string },
    ) => {
      const row = getTreeRowState(state, options, props.row)
      return {
        selected: row.selected,
        checked: row.checked,
        indeterminate: row.indeterminate,
        transitionStatus: props.transitionStatus,
      }
    },
  }),
  empty: slot({
    present: (state: TreeView, options: TreeOptions) => isTreeEmpty(state, options),
    instant: true,
  }),
  status: slot({
    attrs: TREE_STATUS_ATTRS,
    bind: (el: Element, part: PartContext) => {
      const { controller } = treeApiOf(part)
      controller.setStatusElement(el as HTMLElement)
      return () => controller.setStatusElement(null)
    },
  }),
})

/** Whether an item's indicator shows: selected, checked or indeterminate. */
export function isTreeRowOn(state: TreeView, options: TreeOptions, row: TreeItemRow | undefined) {
  const current = getTreeRowState(state, options, row)
  return current.selected || current.checked || current.indeterminate
}

/** The tree's state keys besides the controlled ones. */
export const treeState = (options: TreeOptions) => ({
  revision: 0,
  mounted: false,
  hostActive: Boolean(options.virtualized),
  box: {
    controller: undefined,
    view: undefined as never,
    live: false,
    parts: { items: new Map(), texts: new Map(), contents: new Map(), groups: new Map() },
    registry: undefined,
    commit: undefined,
    commitExpanded: undefined,
    bump: undefined,
    defaultValue: (options as { defaultValue?: unknown }).defaultValue,
  } as TreeBox,
})

const treeApi = (context: Context<any, any>) => {
  let api = treeApis.get(context.instance)
  if (!api) {
    api = createTreeApi(context)
    treeApis.set(context.instance, api)
  }
  return api
}

/**
 * Tree as a primitive (01 · The primitive): the Root is the tree of keyed Items, each with the
 * ItemContent, ItemText, ItemToggle and ItemIndicator inside it; the Empty part while no item is
 * mounted; and the status region after the Root. `TreeController` is its runtime, one per
 * instance, made with the state so the server renders from the options alone: the Root's `bind`
 * gives it the element, and the Items register with it on theirs. A part placed in an Item gets
 * the Item's `TreeItemRow` as its `row` prop from the renderer; an Item gets its enclosing
 * Item's value (`parent`) and depth (`level`). A Group is an instance of its own
 * (`treeGroupPrimitive`), a Collapsible whose `open` is its item's expansion. The tree is its
 * Field's control (`TreeFieldLink`); TreeSelect's tree is `embedded`.
 */
export const treePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tree',
  options: treeOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: treeValueOf as never,
      disabled: isTreeDisabled as never,
    }),
    keysAfterRows,
  ],
  state: treeState,
  api: treeApi,
  slots: treeSlots,
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const treeTags = {
  root: 'div',
  item: 'div',
  itemContent: 'div',
  itemText: 'span',
  itemToggle: 'span',
  itemIndicator: 'span',
  empty: 'div',
  status: 'div',
} as const

type GroupProps = { hiddenUntilFound?: boolean | undefined; keepMounted?: boolean | undefined }
type TreeLink = Linked<typeof treePrimitive>
export interface TreeGroupView {
  readonly root: TreeLink | undefined
}
const groupElements = new WeakMap<object, Element>()

const isGroupOpen = (state: TreeGroupView, options: { row?: TreeItemRow | undefined }) => {
  const root = state.root
  const row = options.row
  if (!root || !row) return false
  const view = root.state as unknown as TreeView
  if (!view.box.controller?.removalPending) {
    return treeInfoOf(view, root.options as TreeOptions, row).expanded
  }
  // The commit that unmounted a focused item: where its focus goes resolves after it.
  const comparer = comparerOf(root.options as TreeOptions)
  return expandedOf(view).some((entry) => compareItemEquality(entry, row.value, comparer))
}

const GROUP: CollapsibleKind = {
  open: isGroupOpen,
  flags: (_, __, props: GroupProps) => ({
    hiddenUntilFound: props.hiddenUntilFound ?? false,
    keepMounted: props.keepMounted ?? false,
  }),
  uncontrolled: () => false,
  change(context, open, _, event) {
    const { root } = context.state as TreeGroupView
    const row = (context.options as { row?: TreeItemRow }).row
    // `beforematch` bubbles: only the group the match is in opens the path to it.
    if (!open || !event || !root || !row) return false
    if (event.target !== groupElements.get(context.instance)) return false
    ;(root.instance.api as unknown as TreeApi).controller.revealForMatch(row.value, event)
    return true
  },
}

const groupApi = /* @__PURE__ */ collapsibleApi(GROUP)

/**
 * A Tree.Group as a primitive: the group element of one item (`panel`, the `collapsible`
 * capability's slot, Collapsible's runtime), open while the item is expanded. Its size is
 * `--tree-group-height` and `--tree-group-width`. The renderer gives it its tree's instance
 * (`root`) and its item's `TreeItemRow` (`row`), and registers it with the tree
 * (`TreeApi.registerGroup`) while it is rendered.
 */
export const treeGroupPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tree-group',
  options: /* @__PURE__ */ defineOptions({
    /** The enclosing Tree's instance, which the group reads when it is made. */
    root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
    /** The enclosing Item's row. */
    row: /* @__PURE__ */ opt.value<TreeItemRow | undefined>({ internal: true }),
    renderer: /* @__PURE__ */ opt.value<CollapsibleRenderer | undefined>(),
  }),
  uses: [{ name: 'collapsible', capability: { name: 'collapsible', slots: ['panel'] } }],
  state: (options: { root?: AnyInstance; row?: TreeItemRow }) => {
    const root = options.root
    const open = isGroupOpen({ root: root as never }, options)
    return {
      root: { ...linked<typeof treePrimitive>(), initial: root } as unknown as ReturnType<
        typeof linked<typeof treePrimitive>
      >,
      ...collapsiblePanelState(open),
    }
  },
  api: (context): CollapsibleApi => {
    const api = groupApi(context)
    return {
      ...api,
      attachPanel(el, part) {
        groupElements.set(context.instance, el)
        const stop = api.attachPanel(el, part)
        ;((context.state as TreeGroupView).root?.state as TreeView | undefined)?.box.flushItems?.()
        return () => {
          stop()
          if (groupElements.get(context.instance) === el) groupElements.delete(context.instance)
        }
      },
    }
  },
  slots: (slot) => ({
    panel: slot({
      props: {
        hiddenUntilFound: /* @__PURE__ */ opt.boolean({
          default: false,
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: {
        role: 'group',
        'data-open': (state, options) => treeFlag(isGroupOpen(state as never, options)),
        'data-closed': (state, options) => treeFlag(!isGroupOpen(state as never, options)),
        'data-starting-style': (state, options, props) => {
          const render = panelRenderOf(GROUP, state, options, props)
          return treeFlag(
            render.transitionStatus === 'starting' || render.shouldPersistHiddenTransitionStyles,
          )
        },
        'data-ending-style': (state, options, props) =>
          treeFlag(panelRenderOf(GROUP, state, options, props).transitionStatus === 'ending'),
        hidden: (state, options, props) =>
          treeFlag(panelRenderOf(GROUP, state, options, props).hidden),
        style: (state, options, props) => {
          const { dimensions } = panelRenderOf(GROUP, state, options, props)
          return (
            `--tree-group-height:${panelSizeOf(dimensions.height)};` +
            `--tree-group-width:${panelSizeOf(dimensions.width)}`
          )
        },
      },
      present: (state, options, props) => panelRenderOf(GROUP, state, options, props).shouldRender,
      bind: (el, part) => (part.api as CollapsibleApi).attachPanel(el as HTMLElement, part),
      state: (state, options, props) => ({
        open: isGroupOpen(state as never, options),
        transitionStatus: panelRenderOf(GROUP, state, options, props).transitionStatus,
      }),
    }),
  }),
})

/** The group's `animation-name: none`, as Collapsible's: a renderer writes it after the author's style. */
export const getTreeGroupAnimationOverride = (instance: AnyInstance) =>
  getPanelAnimationOverride(GROUP, instance)

export const treeGroupTags = { panel: 'div' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const treeSamples = {
  value: [null, 'a1'],
  defaultValue: [undefined, 'b'],
}

const treeNode = (name: string, children?: PartNode[]): PartNode => ({
  part: 'Item',
  props: { value: name, ...(name === 'b' ? {} : { disabled: false }) },
  bind: name === 'b' ? { disabled: { when: 'itemDisabled', value: true, otherwise: false } } : {},
  children: [
    {
      part: 'ItemContent',
      children: [
        { part: 'ItemToggle', children: ['▸'] },
        { part: 'ItemIndicator', children: ['✓'] },
        { part: 'ItemText', children: [name] },
      ],
    },
    ...(children
      ? [
          {
            part: 'Group',
            bind: { keepMounted: { when: 'keepMounted', value: true, otherwise: false } },
            children,
          } as PartNode,
        ]
      : []),
  ],
})

export const treeTree: PartTree = {
  component: 'Tree',
  root: {
    part: 'Root',
    props: { 'aria-label': 'Files' },
    options: true,
    bind: {
      multiple: 'multiple',
      value: { from: 'value', list: ['multiple', '!value=null'] },
      defaultValue: { from: 'defaultValue', list: ['multiple', '!defaultValue=null'] },
      defaultExpanded: { when: 'expanded', value: ['a'] },
    },
    handlers: { onValueChange: 'value?' },
    children: [
      treeNode('a', [treeNode('a1'), treeNode('a2')]),
      treeNode('b'),
      { part: 'Empty', children: ['No files'] },
    ],
  },
}
