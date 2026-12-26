import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  compareItemEquality,
  createChangeEventDetails,
  createGenericEventDetails,
  getGridListAnnouncement,
  getGridListAriaProps,
  getGridListColumnCount,
  getGridListItemAriaProps,
  getGridListKeyMove,
  getGridListKeyboardDrop,
  getGridListMoveValidity,
  getGridListTargetIndex,
  getTreeDropPosition,
  isListboxItemSelected,
  defaultItemEquality,
  getGridListLabels,
  stringifyAsLabel,
  styleToString,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  GridListAnnouncement,
  GridListDropPosition,
  GridListLabels,
  GridListLayout,
  GridListMove,
  GridListMoveDetails,
  GridListOrientation,
  ItemEqualityComparer,
  Props,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Typeahead } from './popups/typeahead'
import { Timeout } from './popups/timeout'
import { isEditableTarget } from './editable-target'
import { TabEntry, getItemControls, getTabbableOutside, handleItemTab } from './item-controls'
import { isInsideControl } from './surface-press'
import { RowSelection } from './row-selection'
import type { RowSelectionEvent } from './row-selection'
import { watchItemMoves } from './document-order'
import { LiveStatus } from './live-status'
import { autoScrollOnDrag } from './drag-auto-scroll'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { eventAt } from './event-at'
import { keysAfterRows } from './keys-after-rows'
import { createVirtualizerRegistry, withVirtualizerHighlight } from './virtualizer-host'
import type { VirtualizerRegistry } from './virtualizer-host'

/**
 * The DOM glue of Grid List: the registry of mounted rows, the roving tab stop, the keyboard of
 * the list and the wrapped layouts, the controls of a row (Tab, F2, Escape, arrows), presses,
 * selection, `onAction`, typeahead, virtualized rows, the keyboard and pointer moves, the status
 * region and the development warnings. The adapters hold `value` and render what `getItemInfo`
 * says.
 */

/** What caused a value change or an action. */
export type GridListCommitReason = 'pointer' | 'keyboard'

/** What caused a move: a pointer drop, a key, or `actionsRef` (`none`). */
export type GridListMoveReason = 'drop' | 'keyboard' | 'none'

export interface GridListHighlightDetails {
  reason: 'keyboard' | 'none'
  /** The index of the row in `items`. */
  index: number
  event: Event | undefined
}

/** The details `onAction` receives. */
export interface GridListActionDetails {
  reason: GridListCommitReason
  event: Event
}

/** What a mounted row tells the controller about itself. */
export interface GridListItemMeta {
  value: unknown
  disabled: boolean
  /** The Item's own `selectable`. */
  selectable: boolean
  /** The position in `items` (virtualized). */
  index?: number | undefined
  /** The `label` prop. */
  label?: string | undefined
  /** Whether an ItemHandle is mounted: it is then the only drag source. */
  hasHandle: boolean
  /** The row's name: ItemText, else ItemContent. */
  getText(): string
  /** The ItemContent element (the gridcell). */
  getContent(): HTMLElement | null
  onAction?: ((eventDetails: GridListActionDetails) => void) | undefined
}

export interface GridListControllerParams {
  selectable: boolean
  multiple: boolean
  disallowEmptySelection: boolean
  selectOnPress: boolean
  disabled: boolean
  layout: GridListLayout
  orientation: GridListOrientation
  columns?: number | undefined
  loopFocus: boolean
  direction: 'ltr' | 'rtl'
  allowMove: boolean
  /** Whether the default tab stop skips disabled rows (the tag lists); Grid List lands on the first. */
  firstEnabledTabStop?: boolean | undefined
  isItemEqualToValue: ItemEqualityComparer
  items?: readonly unknown[] | undefined
  virtualized?: boolean | undefined
  itemToStringLabel?: ((item: any) => string) | undefined
  isItemDisabled?: ((item: any) => boolean) | undefined
  labels: GridListLabels
  locale?: Intl.LocalesArgument | undefined
  canMove?: ((details: GridListMoveDetails) => boolean) | undefined
  onItemMove?:
    | ((details: GridListMoveDetails, eventDetails: ChangeEventDetails<GridListMoveReason>) => void)
    | undefined
  onItemHighlighted?: ((value: unknown, details: GridListHighlightDetails) => void) | undefined
  onHighlightChange?: ((value: unknown) => void) | undefined
  getValue(): unknown
  /** Reports a new value; returns whether it was applied (not canceled). */
  commit(value: unknown, reason: GridListCommitReason, event: Event): boolean
  /** The controller's own state changed (registry, focus, moves): render again. */
  onStateChange(): void
}

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface GridListKeyboardEvent {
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

/** What a row renders, from the controller's state. */
export interface GridListItemInfo {
  /** Whether the row takes selection: root and Item `selectable`, and enabled. */
  selectable: boolean
  selected: boolean
  disabled: boolean
  tabStop: boolean
  highlighted: boolean
  moving: boolean
  dropTarget: GridListDropPosition | null
  dragging: boolean
}

interface Registration {
  element: HTMLElement
  getMeta(): GridListItemMeta
}

/** The rows a navigation works on: the mounted ones in document order, or all of `items`. */
interface View {
  count: number
  value(index: number): unknown
  disabled(index: number): boolean
  /** Whether a range or Ctrl/Cmd+A takes the row. */
  selectable(index: number): boolean
  label(index: number): string
  element(index: number): HTMLElement | null
  indexOf(value: unknown): number
}

const NO_STORE = { select: () => null }

/** Inputs that take no arrow keys or text, so the row's keys work from them (decision 20). */
const NON_EDITABLE_INPUT_TYPES = ['checkbox', 'button', 'submit', 'reset', 'image', 'file', 'color']

export class GridListController {
  private registrations = new Map<HTMLElement, Registration>()
  private revision = 0
  private stateRevision = 0
  private ordered: Registration[] = []
  private orderedRevision = -1
  private tabStopCache: { key: unknown[]; value: unknown } | null = null
  private typeahead: Typeahead
  private labelsList: Array<string | null> = []
  private typeaheadIndex = -1
  private typeaheadView: View | null = null
  /** The last focused row: it keeps the tab stop after focus leaves. */
  private focusedValue: unknown = undefined
  private hasFocus = false
  private highlightedValue: unknown = undefined
  private selection = new RowSelection<GridListCommitReason>(() => {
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
  private moving: unknown[] | null = null
  private dragging: unknown[] | null = null
  private dragSource: HTMLElement | null = null
  private dropped = false
  private dropTarget: { value: unknown; position: GridListDropPosition } | null = null
  private pending: { index: number; restore: boolean } | null = null
  private pendingTimeout = new Timeout()
  private refocusTimeout = new Timeout()
  private status = new LiveStatus()
  private root: HTMLElement | null = null
  private tabEntry = new TabEntry((target, backward) => this.getEntryTarget(target, backward))
  /** Focus is inside the list but in no row (`Empty`). */
  private focusOutsideRows = false

  constructor(private readonly getParams: () => GridListControllerParams) {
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
          if (this.typeaheadView) {
            this.goTo(this.typeaheadView, index, 'keyboard', toNativeEvent(event))
          }
        },
        onTyping: undefined,
        resetMs: 750,
      }),
      -1,
    )
  }

  // -------------------------------------------------------------------------------------------
  // Registry
  // -------------------------------------------------------------------------------------------

  /** Registers a mounted row; returns the cleanup for when it unmounts. */
  registerItem = (element: HTMLElement, getMeta: () => GridListItemMeta) => {
    const wasEmpty = this.registrations.size === 0
    this.registrations.set(element, { element, getMeta })
    this.invalidate()
    if (this.pending) {
      this.pendingTimeout.start(0, () => this.flushPending())
    }
    if (wasEmpty && this.focusOutsideRows) {
      queueMicrotask(() => this.focusFirstAfterEmpty())
    }
    return () => {
      const doc = ownerDocument(element)
      const wasFocused = contains(element, activeElement(doc))
      const previousOrder = this.getOrdered()
      const meta = getMeta()
      this.registrations.delete(element)
      this.invalidate()
      const holdsStop = this.matches(this.focusedValue, meta.value)
      if (!wasFocused && !holdsStop) {
        return
      }
      if (this.isVirtual()) {
        if ((wasFocused || this.hasFocus) && !this.pending) {
          const index = this.resolveIndex({ element, getMeta })
          if (index !== -1) {
            this.pending = { index, restore: true }
          }
        }
        return
      }
      const position = previousOrder.findIndex((entry) => entry.element === element)
      const focus = wasFocused || this.hasFocus
      queueMicrotask(() => this.focusAfterRemoval(previousOrder, position, meta.value, focus))
    }
  }

  /** A mounted row's meta changed (disabled, a handle, a new index): read it again. */
  itemChanged() {
    this.invalidate()
  }

  /** The number of registered rows. */
  get size() {
    return this.registrations.size
  }

  /** The values of the registered rows. */
  getRegisteredValues() {
    return Array.from(this.registrations.values(), (entry) => entry.getMeta().value)
  }

  /** Whether the list has no rows: `items` when virtualized, else the registry (`false` before it). */
  isEmpty(registered: boolean) {
    if (this.isVirtual()) {
      return this.getParams().items!.length === 0
    }
    return registered ? this.registrations.size === 0 : false
  }

  private matches(a: unknown, b: unknown) {
    return (
      a !== undefined &&
      b !== undefined &&
      compareItemEquality(a, b, this.getParams().isItemEqualToValue)
    )
  }

  private invalidate() {
    this.revision += 1
    this.notify()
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

  private getOrdered() {
    if (this.orderedRevision === this.revision) {
      return this.ordered
    }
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
    this.ordered = list
    this.orderedRevision = this.revision
    return list
  }

  private getRegistration(value: unknown): Registration | undefined {
    for (const entry of this.registrations.values()) {
      if (entry.element.isConnected && this.matches(entry.getMeta().value, value)) {
        return entry
      }
    }
    return undefined
  }

  private findRegistration(target: EventTarget | null): Registration | undefined {
    let node = target as Node | null
    while (node && node !== this.root) {
      const entry = this.registrations.get(node as HTMLElement)
      if (entry) {
        return entry
      }
      node = node.parentNode
    }
    return undefined
  }

  /** The position of a row in `items`: its `index`, else found by value. */
  private resolveIndex(entry: Registration) {
    const meta = entry.getMeta()
    if (meta.index != null) {
      return meta.index
    }
    const params = this.getParams()
    return (params.items ?? []).findIndex((item) =>
      compareItemEquality(item, meta.value, params.isItemEqualToValue),
    )
  }

  private createView(): View {
    const params = this.getParams()
    const rowSelectable = (disabled: boolean, own: boolean | undefined) =>
      params.selectable && own !== false && !disabled && !params.disabled
    if (!this.isVirtual()) {
      const ordered = this.getOrdered()
      return {
        count: ordered.length,
        value: (index) => ordered[index].getMeta().value,
        disabled: (index) => ordered[index].getMeta().disabled,
        selectable: (index) => {
          const meta = ordered[index].getMeta()
          return rowSelectable(meta.disabled, meta.selectable)
        },
        label: (index) => this.getMetaText(ordered[index].getMeta()),
        element: (index) => ordered[index]?.element ?? null,
        indexOf: (value) =>
          ordered.findIndex((entry) => this.matches(entry.getMeta().value, value)),
      }
    }
    const items = params.items!
    const mounted = new Map<number, Registration>()
    for (const entry of this.registrations.values()) {
      if (entry.element.isConnected) {
        mounted.set(this.resolveIndex(entry), entry)
      }
    }
    const disabled = (index: number) =>
      Boolean(mounted.get(index)?.getMeta().disabled) ||
      Boolean(params.isItemDisabled?.(items[index]))
    return {
      count: items.length,
      value: (index) => items[index],
      disabled,
      selectable: (index) =>
        rowSelectable(disabled(index), mounted.get(index)?.getMeta().selectable),
      label: (index) => {
        const meta = mounted.get(index)?.getMeta()
        if (meta) {
          return this.getMetaText(meta)
        }
        return stringifyAsLabel(items[index], params.itemToStringLabel)
      },
      element: (index) => mounted.get(index)?.element ?? null,
      indexOf: (value) => items.findIndex((item) => this.matches(item, value)),
    }
  }

  private getMetaText(meta: GridListItemMeta) {
    if (meta.label) {
      return meta.label
    }
    const text = meta.getText().trim()
    if (text) {
      return text
    }
    return stringifyAsLabel(meta.value, this.getParams().itemToStringLabel)
  }

  /** The name of a row, as the announcements read it. */
  getItemName(value: unknown) {
    const meta = this.getRegistration(value)?.getMeta()
    if (meta) {
      return this.getMetaText(meta)
    }
    return stringifyAsLabel(value, this.getParams().itemToStringLabel)
  }

  private isSelected(value: unknown) {
    const params = this.getParams()
    return isListboxItemSelected(
      params.getValue(),
      value,
      params.multiple,
      params.isItemEqualToValue,
    )
  }

  /**
   * The row holding the tab stop: the last focused one, else the first selected, else the first.
   * Before any row registered (server markup), only a row matching the selected value has it.
   */
  private getTabStopValue(): { value: unknown } | { ssr: unknown } | null {
    const params = this.getParams()
    if (params.disabled) {
      return null
    }
    const key = [
      this.revision,
      this.stateRevision,
      params.getValue(),
      params.items,
      params.virtualized,
      params.selectable,
      params.multiple,
      params.isItemEqualToValue,
      params.firstEnabledTabStop,
    ]
    if (
      this.tabStopCache &&
      key.every((entry, index) => Object.is(entry, this.tabStopCache!.key[index]))
    ) {
      return this.tabStopCache.value as { value: unknown } | null
    }
    let result: { value: unknown } | { ssr: unknown } | null = null
    if (!this.isVirtual() && this.registrations.size === 0) {
      const value = params.getValue()
      const first = params.multiple ? (Array.isArray(value) ? value[0] : undefined) : value
      result = params.selectable && first != null ? { ssr: first } : null
    } else {
      const view = this.createView()
      let index = this.focusedValue === undefined ? -1 : view.indexOf(this.focusedValue)
      if (index === -1 && params.selectable) {
        for (let current = 0; current < view.count; current += 1) {
          if (this.isSelected(view.value(current))) {
            index = current
            break
          }
        }
      }
      if (index === -1 && params.firstEnabledTabStop) {
        for (let current = 0; current < view.count; current += 1) {
          if (!view.disabled(current)) {
            index = current
            break
          }
        }
      }
      if (index === -1 && view.count > 0) {
        index = 0
      }
      result = index === -1 ? null : { value: view.value(index) }
    }
    this.tabStopCache = { key, value: result }
    return result
  }

  /** What a row renders. `own` is the Item's own `disabled` and `selectable`. */
  getItemInfo(value: unknown, own: { disabled: boolean; selectable: boolean }): GridListItemInfo {
    const params = this.getParams()
    const disabled =
      params.disabled || own.disabled || Boolean(this.isVirtual() && params.isItemDisabled?.(value))
    const stop = this.getTabStopValue()
    const tabStop =
      stop != null &&
      ('value' in stop ? this.matches(stop.value, value) : this.matches(stop.ssr, value))
    return {
      selectable: params.selectable && own.selectable && !disabled,
      selected: params.selectable && own.selectable && this.isSelected(value),
      disabled,
      tabStop,
      highlighted: this.matches(this.highlightedValue, value),
      moving: Boolean(this.moving?.some((entry) => this.matches(entry, value))),
      dropTarget:
        this.dropTarget && this.matches(this.dropTarget.value, value)
          ? this.dropTarget.position
          : null,
      dragging: Boolean(this.dragging?.some((entry) => this.matches(entry, value))),
    }
  }

  /** Whether a keyboard move is pending. */
  isMoving() {
    return this.moving != null
  }

  /** The element of the row holding the tab stop. */
  getTabStopElement() {
    const stop = this.getTabStopValue()
    return stop && 'value' in stop ? (this.getRegistration(stop.value)?.element ?? null) : null
  }

  /** Stops the typing session and the timers. `setRootElement(null)` removes the listeners. */
  dispose() {
    this.typeahead.dispose()
    this.pendingTimeout.clear()
    this.refocusTimeout.clear()
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  /** Registers the grid element: its focus is tracked, and a Tab entry lands on the tab stop. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    if (this.root) {
      this.root.removeEventListener('focusin', this.handleFocusIn)
      this.root.removeEventListener('focusout', this.handleFocusOut)
    }
    this.root = element
    if (element) {
      element.addEventListener('focusin', this.handleFocusIn)
      element.addEventListener('focusout', this.handleFocusOut)
    }
    this.tabEntry.setRoot(element)
  }

  /** Where a Tab entry onto `target` lands: the tab stop row, or past a disabled list. */
  private getEntryTarget(target: Element, backward: boolean): HTMLElement | null {
    if (this.getParams().disabled) {
      return this.findRegistration(target)
        ? getTabbableOutside(this.root!, backward ? -1 : 1)
        : null
    }
    if (this.isInNestedGrid(target)) {
      return null
    }
    return this.getTabStopElement()
  }

  private handleFocusIn = (event: FocusEvent) => {
    const target = getTarget(event) as Element | null
    if (this.tabEntry.isRedirected(target)) {
      return
    }
    if (!target || this.isInNestedGrid(target)) {
      return
    }
    const entry = this.findRegistration(target)
    if (!entry) {
      this.focusOutsideRows = true
      return
    }
    this.focusOutsideRows = false
    this.pending = null
    this.hasFocus = true
    const value = entry.getMeta().value
    if (this.matches(this.focusedValue, value) && this.matches(this.highlightedValue, value)) {
      return
    }
    this.focusedValue = value
    this.setHighlighted(value)
    this.touch()
  }

  private handleFocusOut = (event: FocusEvent) => {
    const related = event.relatedTarget as Element | null
    if (contains(this.root, related)) {
      return
    }
    if (related) {
      this.focusOutsideRows = false
    }
    const target = getTarget(event) as Element | null
    if (related == null && target) {
      // A focused row that is removed (by a virtualizer, or by a framework that removes elements
      // before its cleanups run) blurs while still attached: not leaving until the removal has
      // moved focus to another row.
      queueMicrotask(() => {
        if (target.isConnected) {
          this.leave()
        } else if (!this.isVirtual()) {
          queueMicrotask(() => {
            if (!this.root || !contains(this.root, activeElement(ownerDocument(this.root)))) {
              this.leave()
            }
          })
        }
      })
      return
    }
    this.leave()
  }

  private leave() {
    this.typeahead.sync()
    this.selection.clearAnchor()
    this.pending = null
    this.hasFocus = false
    this.setHighlighted(undefined)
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

  private isInNestedGrid(element: Element) {
    const grid = typeof element.closest === 'function' ? element.closest('[role="grid"]') : null
    return grid != null && grid !== this.root
  }

  private isFocusFree(element: HTMLElement) {
    const doc = ownerDocument(element)
    const active = activeElement(doc)
    return !active || active === doc.body || (this.root != null && contains(this.root, active))
  }

  private goTo(view: View, index: number, reason: 'keyboard' | 'none', event?: Event) {
    const element = view.element(index)
    if (!element && this.isVirtual()) {
      this.pending = { index, restore: false }
      this.getParams().onItemHighlighted?.(view.value(index), { reason, index, event })
      return
    }
    this.pending = null
    element?.focus()
  }

  private flushPending() {
    const pending = this.pending
    if (!pending) {
      return
    }
    const entry = Array.from(this.registrations.values()).find(
      (item) => item.element.isConnected && this.resolveIndex(item) === pending.index,
    )
    if (!entry) {
      return
    }
    this.pending = null
    if (this.isFocusFree(entry.element)) {
      entry.element.focus({ preventScroll: pending.restore })
    }
  }

  private focusAfterRemoval(
    previousOrder: Registration[],
    position: number,
    removedValue: unknown,
    focus: boolean,
  ) {
    if (this.getRegistration(removedValue)) {
      return
    }
    // A framework that mounts the following rows again hands over new elements: found by value.
    const alive = (entry: Registration) =>
      this.registrations.has(entry.element) && entry.element.isConnected
        ? entry
        : this.getRegistration(entry.getMeta().value)
    let target: Registration | undefined
    if (position !== -1) {
      for (let index = position + 1; index < previousOrder.length && !target; index += 1) {
        target = alive(previousOrder[index])
      }
      for (let index = position - 1; index >= 0 && !target; index -= 1) {
        target = alive(previousOrder[index])
      }
    }
    if (!target) {
      target = this.getOrdered()[0]
    }
    this.focusedValue = target ? target.getMeta().value : undefined
    this.touch()
    if (!focus || !target) {
      return
    }
    const doc = ownerDocument(target.element)
    const active = activeElement(doc)
    if (!active || active === doc.body) {
      target.element.focus()
    }
  }

  private focusFirstAfterEmpty() {
    if (!this.focusOutsideRows) {
      return
    }
    const first = this.getOrdered()[0]
    if (!first) {
      return
    }
    const doc = ownerDocument(first.element)
    const active = activeElement(doc)
    if (!active || active === doc.body || (this.root && contains(this.root, active))) {
      this.focusOutsideRows = false
      first.element.focus()
    }
  }

  /**
   * Moves focus to the row with this value, for a controlled `highlightedValue`. Only while focus
   * is inside the list: it never takes focus from the rest of the page.
   */
  highlightValue(value: unknown) {
    if (value == null || !this.hasFocus || this.matches(this.highlightedValue, value)) {
      return
    }
    const view = this.createView()
    const index = view.indexOf(value)
    if (index !== -1) {
      this.goTo(view, index, 'none')
    }
  }

  /** The row's controls: the tabbable elements of its ItemContent, minus a nested list's. */
  private getControls(entry: Registration): HTMLElement[] {
    const content = entry.getMeta().getContent() ?? entry.element
    return getItemControls(
      content,
      (element) => element === entry.element || this.isInNestedGrid(element),
    )
  }

  // -------------------------------------------------------------------------------------------
  // Selection and actions
  // -------------------------------------------------------------------------------------------

  private canSelect(meta: GridListItemMeta) {
    const params = this.getParams()
    return (
      params.selectable &&
      meta.selectable &&
      !meta.disabled &&
      !params.disabled &&
      !(this.isVirtual() && params.isItemDisabled?.(meta.value))
    )
  }

  private isRowDisabled(meta: GridListItemMeta) {
    const params = this.getParams()
    return (
      params.disabled ||
      meta.disabled ||
      Boolean(this.isVirtual() && params.isItemDisabled?.(meta.value))
    )
  }

  /** Selects or toggles a row the way a press, Enter, Space or the indicator does. */
  private toggle(meta: GridListItemMeta, reason: GridListCommitReason, event: Event) {
    this.selection.toggle(meta.value, reason, event)
  }

  private selectRange(view: View, targetIndex: number, reason: GridListCommitReason, event: Event) {
    this.selection.selectRange(view, targetIndex, reason, event)
  }

  private selectAll(event: Event) {
    this.selection.selectAll(this.createView(), 'keyboard', event)
  }

  private announceSelection(event: RowSelectionEvent) {
    this.announceEvent(
      event.type === 'selected' || event.type === 'deselected'
        ? { type: event.type, name: this.getItemName(event.value) }
        : event,
    )
  }

  private runAction(meta: GridListItemMeta, reason: GridListCommitReason, event: Event) {
    meta.onAction?.(createGenericEventDetails(reason, event) as GridListActionDetails)
  }

  // -------------------------------------------------------------------------------------------
  // Presses
  // -------------------------------------------------------------------------------------------

  /** A click on a row: focus it, then select (with `selectOnPress`) or run `onAction`. */
  onItemClick(element: HTMLElement, rawEvent: any) {
    const event = toNativeEvent(rawEvent) as MouseEvent
    const entry = this.registrations.get(element)
    const target = (getTarget(event) ?? rawEvent.target) as Element | null
    if (!entry || !target || !contains(element, target) || this.isInNestedGrid(target)) {
      return
    }
    if (isInsideControl(target, element)) {
      return
    }
    const params = this.getParams()
    if (params.disabled) {
      return
    }
    if (!contains(element, activeElement(ownerDocument(element)))) {
      element.focus({ preventScroll: true })
    }
    const meta = entry.getMeta()
    if (this.isRowDisabled(meta)) {
      return
    }
    if (params.selectOnPress && this.canSelect(meta)) {
      if (params.multiple && event.shiftKey && this.selection.hasAnchor) {
        const view = this.createView()
        const index = view.indexOf(meta.value)
        if (index !== -1) {
          this.selectRange(view, index, 'pointer', event)
        }
        return
      }
      this.toggle(meta, 'pointer', event)
      return
    }
    this.runAction(meta, 'pointer', event)
  }

  /** A press on ItemIndicator: toggles the row's selection, also without `selectOnPress`. */
  onIndicatorPress(itemElement: HTMLElement | null, rawEvent: any) {
    const event = toNativeEvent(rawEvent)
    rawEvent.stopPropagation?.()
    const entry = itemElement ? this.registrations.get(itemElement) : undefined
    if (!entry || this.getParams().disabled) {
      return
    }
    itemElement!.focus({ preventScroll: true })
    const meta = entry.getMeta()
    if (this.canSelect(meta)) {
      this.toggle(meta, 'pointer', event)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------------------------

  /** The list's keyboard, for a key on a row or on a control inside one. */
  onKeyDown = (event: GridListKeyboardEvent) => {
    const root = this.root
    const target = event.target as Element | null
    if (event.defaultPrevented || !root || !target || !contains(root, target)) {
      return
    }
    if (this.isInNestedGrid(target)) {
      return
    }
    const entry = this.findRegistration(target)
    if (!entry) {
      return
    }
    const params = this.getParams()
    const meta = entry.getMeta()
    const isRow = target === entry.element
    if (event.key === 'Tab') {
      this.handleTab(event, entry, target, isRow)
      return
    }
    if (params.disabled) {
      return
    }
    if (!isRow) {
      if (!this.isRowDisabled(meta)) {
        this.handleControlKey(event, entry, target)
      }
      return
    }
    this.handleRowKey(event, entry)
  }

  private handleTab(
    event: GridListKeyboardEvent,
    entry: Registration,
    target: Element,
    isRow: boolean,
  ) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    const disabled = this.isRowDisabled(entry.getMeta())
    handleItemTab(event, {
      root: this.root!,
      item: entry.element,
      controls: disabled ? [] : this.getControls(entry),
      target: isRow ? entry.element : target,
      disabled,
    })
  }

  private handleControlKey(event: GridListKeyboardEvent, entry: Registration, target: Element) {
    const params = this.getParams()
    const { key } = event
    const anyModifier = event.shiftKey || event.ctrlKey || event.metaKey || event.altKey
    if ((key === 'F2' || key === 'Escape') && !anyModifier) {
      event.preventDefault()
      entry.element.focus()
      return
    }
    if (
      anyModifier ||
      params.layout !== 'list' ||
      params.orientation !== 'vertical' ||
      isEditableTarget(target, entry.element, { allowInputTypes: NON_EDITABLE_INPUT_TYPES })
    ) {
      return
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      const view = this.createView()
      const next = getGridListTargetIndex({
        move: key === 'ArrowDown' ? 'next' : 'previous',
        from: view.indexOf(entry.getMeta().value),
        count: view.count,
        columns: 1,
        loop: params.loopFocus,
      })
      if (next != null) {
        this.goTo(view, next, 'keyboard', toNativeEvent(event))
      }
      return
    }
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') {
      return
    }
    const forward = (key === 'ArrowRight') !== (params.direction === 'rtl')
    const controls = this.getControls(entry)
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
      entry.element.focus()
    }
  }

  private getColumns(view: View) {
    const params = this.getParams()
    if (params.layout !== 'grid') {
      return 1
    }
    if (params.columns != null && params.columns > 0) {
      return params.columns
    }
    const offsets: number[] = []
    for (let index = 0; index < view.count; index += 1) {
      const element = view.element(index)
      if (element) {
        offsets.push(element.getBoundingClientRect().top)
      }
    }
    return getGridListColumnCount(offsets)
  }

  private handleRowKey(event: GridListKeyboardEvent, entry: Registration) {
    const params = this.getParams()
    const meta = entry.getMeta()
    const native = toNativeEvent(event) as KeyboardEvent
    const { key } = event
    const mod = event.ctrlKey || event.metaKey
    const noModifier = !mod && !event.shiftKey && !event.altKey
    const lower = key.toLowerCase()

    if (params.allowMove && mod && !event.shiftKey && !event.altKey) {
      if (lower === 'x') {
        event.preventDefault()
        this.startMove(meta.value)
        return
      }
      if (lower === 'v' && this.moving) {
        event.preventDefault()
        this.completeKeyboardMove(meta, native)
        return
      }
    }
    if (key === 'Escape') {
      if (this.moving && noModifier) {
        event.preventDefault()
        event.stopPropagation()
        this.cancelMove()
      }
      return
    }
    if (key === 'F2') {
      if (noModifier && !this.isRowDisabled(meta)) {
        const controls = this.getControls(entry)
        if (controls.length > 0) {
          event.preventDefault()
          controls[0].focus()
        }
      }
      return
    }
    if (mod && !event.shiftKey && !event.altKey && lower === 'a') {
      if (params.multiple && params.selectable) {
        event.preventDefault()
        this.selectAll(native)
      }
      return
    }
    if (key === ' ' && this.typeahead.isTyping && !mod && !event.altKey) {
      this.runTypeahead(event, meta)
      return
    }
    if (key === ' ' && event.shiftKey && !mod && !event.altKey) {
      if (params.multiple && params.selectable) {
        event.preventDefault()
        const view = this.createView()
        const index = view.indexOf(meta.value)
        if (index !== -1) {
          this.selection.ensureAnchor(meta.value)
          this.selectRange(view, index, 'keyboard', native)
        }
      }
      return
    }
    if ((key === 'Enter' || key === ' ') && noModifier) {
      if (this.isRowDisabled(meta)) {
        return
      }
      event.preventDefault()
      const selectable = this.canSelect(meta)
      if (key === 'Enter' ? !meta.onAction && selectable : selectable) {
        this.toggle(meta, 'keyboard', native)
      } else {
        this.runAction(meta, 'keyboard', native)
      }
      return
    }
    if (
      params.layout === 'list' &&
      params.orientation === 'vertical' &&
      (key === 'ArrowRight' || key === 'ArrowLeft')
    ) {
      const forward = (key === 'ArrowRight') !== (params.direction === 'rtl')
      if (noModifier && forward && !this.isRowDisabled(meta)) {
        const controls = this.getControls(entry)
        if (controls.length > 0) {
          event.preventDefault()
          controls[0].focus()
        }
      }
      return
    }
    const move = getGridListKeyMove({
      key,
      modifiers: event,
      layout: params.layout,
      orientation: params.orientation,
      direction: params.direction,
    })
    if (move != null) {
      if (event.shiftKey && !(params.multiple && params.selectable)) {
        return
      }
      event.preventDefault()
      this.moveFocus(meta, move, event.shiftKey, native)
      return
    }
    if (key.length === 1 && !mod && !event.altKey) {
      this.runTypeahead(event, meta)
    }
  }

  private moveFocus(meta: GridListItemMeta, move: GridListMove, extend: boolean, event: Event) {
    const params = this.getParams()
    const view = this.createView()
    const from = view.indexOf(meta.value)
    const next = getGridListTargetIndex({
      move,
      from,
      count: view.count,
      columns: this.getColumns(view),
      loop: params.loopFocus,
    })
    if (next == null) {
      return
    }
    if (extend) {
      this.selection.ensureAnchor(meta.value)
      this.selectRange(view, next, 'keyboard', event)
    }
    this.goTo(view, next, 'keyboard', event)
  }

  private runTypeahead(event: GridListKeyboardEvent, meta: GridListItemMeta) {
    const view = this.createView()
    this.typeaheadView = view
    this.labelsList = Array.from({ length: view.count }, (_, index) => view.label(index))
    this.typeaheadIndex = view.indexOf(meta.value)
    this.typeahead.onKeyDown(event)
  }

  // -------------------------------------------------------------------------------------------
  // Moves
  // -------------------------------------------------------------------------------------------

  /** The rows a move started on `value` takes: the selected ones when it is selected. */
  private getMoveItems(value: unknown): unknown[] {
    const params = this.getParams()
    const view = this.createView()
    const enabled = (entry: unknown) => {
      const index = view.indexOf(entry)
      return index !== -1 && !view.disabled(index) && !params.disabled
    }
    if (params.selectable && this.isSelected(value)) {
      const selected = params.multiple ? toArray(params.getValue()) : [params.getValue()]
      const ordered = selected.filter(enabled)
      ordered.sort((a, b) => view.indexOf(a) - view.indexOf(b))
      if (ordered.length > 0) {
        return ordered
      }
    }
    return enabled(value) ? [value] : []
  }

  private isUnmovable = (value: unknown) => {
    const params = this.getParams()
    const view = this.createView()
    const index = view.indexOf(value)
    return params.disabled || index === -1 || view.disabled(index)
  }

  /** Starts a keyboard move of the rows `value` takes (the focused row when omitted). */
  startMove(value?: unknown) {
    const params = this.getParams()
    if (!params.allowMove || params.disabled) {
      return
    }
    const started = value ?? this.focusedValue
    if (started === undefined) {
      return
    }
    const items = this.getMoveItems(started)
    if (items.length === 0) {
      return
    }
    this.moving = items
    this.touch()
    this.announceEvent({ type: 'cut', names: items.map((entry) => this.getItemName(entry)) })
  }

  private completeKeyboardMove(meta: GridListItemMeta, event: Event) {
    const items = this.moving
    if (!items) {
      return
    }
    const view = this.createView()
    const firstMovedIndex = Math.min(...items.map((entry) => view.indexOf(entry)))
    const position = getGridListKeyboardDrop({
      targetIndex: view.indexOf(meta.value),
      firstMovedIndex,
    })
    this.completeMove(meta.value, position, 'keyboard', event)
  }

  /** Drops the moving rows at the target; returns whether the move was reported and kept. */
  completeMove(
    target: unknown,
    position: GridListDropPosition,
    reason: GridListMoveReason = 'none',
    event?: Event,
  ): boolean {
    const params = this.getParams()
    const items = this.moving
    if (!items) {
      return false
    }
    const done = this.reportMove({ items: items.slice(), target, position }, reason, event)
    if (done) {
      this.moving = null
      this.touch()
    }
    return done && Boolean(params.onItemMove)
  }

  /** Cancels a pending move. */
  cancelMove() {
    if (!this.moving) {
      return
    }
    this.moving = null
    this.touch()
    this.announceEvent({ type: 'moveCanceled' })
  }

  private reportMove(
    details: GridListMoveDetails,
    reason: GridListMoveReason,
    event: Event | undefined,
  ) {
    const params = this.getParams()
    if (
      !getGridListMoveValidity({
        details,
        isDisabled: this.isUnmovable,
        canMove: params.canMove,
        comparer: params.isItemEqualToValue,
      })
    ) {
      return false
    }
    const eventDetails = createChangeEventDetails(reason, event)
    params.onItemMove?.(details, eventDetails)
    if (eventDetails.isCanceled) {
      return false
    }
    this.announceEvent({
      type: 'moved',
      names: details.items.map((value) => this.getItemName(value)),
      target: this.getItemName(details.target),
      position: details.position,
    })
    this.keepFocusOn(details.items[0])
    return true
  }

  /** After the app reorders, focus stays on the first moved row, found again by its value. */
  private keepFocusOn(value: unknown) {
    this.focusedValue = value
    this.refocusTimeout.start(0, () => {
      const element = this.getRegistration(value)?.element
      if (!element || !this.root) {
        return
      }
      const doc = ownerDocument(element)
      const active = activeElement(doc)
      if (active === element) {
        return
      }
      if (!active || active === doc.body || contains(this.root, active)) {
        element.focus({ preventScroll: true })
      }
    })
  }

  /** The drag and drop props of a row: a drop target always, a drag source without a handle. */
  getItemDragProps(getItemElement: () => HTMLElement | null, hasHandle: boolean): Props {
    const params = this.getParams()
    if (!params.allowMove || params.disabled) {
      return {}
    }
    return {
      ...(hasHandle ? {} : this.getDragSourceProps(getItemElement)),
      onDragOver: (raw: any) => {
        const event = toNativeEvent(raw) as DragEvent
        const element = getItemElement()
        const meta = element ? this.registrations.get(element)?.getMeta() : undefined
        if (!element || !meta || !this.dragging) {
          return
        }
        const position = this.measureDrop(element, event)
        const valid = getGridListMoveValidity({
          details: { items: this.dragging, target: meta.value, position },
          isDisabled: this.isUnmovable,
          canMove: params.canMove,
          comparer: params.isItemEqualToValue,
        })
        autoScrollOnDrag(
          element,
          event,
          params.layout === 'list' && params.orientation === 'horizontal' ? 'inline' : 'block',
        )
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
        this.setDropTarget({ value: meta.value, position })
      },
      onDragLeave: (raw: any) => {
        const element = getItemElement()
        const related = raw.relatedTarget as Element | null
        if (!element || (related && contains(element, related))) {
          return
        }
        const meta = this.registrations.get(element)?.getMeta()
        if (meta && this.dropTarget && this.matches(this.dropTarget.value, meta.value)) {
          this.setDropTarget(null)
        }
      },
      onDrop: (raw: any) => {
        const event = toNativeEvent(raw) as DragEvent
        const element = getItemElement()
        const meta = element ? this.registrations.get(element)?.getMeta() : undefined
        const items = this.dragging
        if (!element || !meta || !items) {
          return
        }
        event.preventDefault()
        const position = this.measureDrop(element, event)
        this.dropped = true
        this.reportMove({ items: items.slice(), target: meta.value, position }, 'drop', event)
        this.endDrag()
      },
    }
  }

  /** The drag source props of ItemHandle. */
  getHandleDragProps(getItemElement: () => HTMLElement | null): Props {
    const params = this.getParams()
    if (!params.allowMove || params.disabled) {
      return {}
    }
    return this.getDragSourceProps(getItemElement)
  }

  private getDragSourceProps(getItemElement: () => HTMLElement | null): Props {
    return {
      draggable: true,
      onDragStart: (raw: any) => {
        const event = toNativeEvent(raw) as DragEvent
        const element = getItemElement()
        const meta = element ? this.registrations.get(element)?.getMeta() : undefined
        if (!element || !meta || this.isRowDisabled(meta)) {
          event.preventDefault()
          return
        }
        const items = this.getMoveItems(meta.value)
        if (items.length === 0) {
          event.preventDefault()
          return
        }
        this.dragging = items
        this.dragSource = element
        this.dropped = false
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move'
          try {
            event.dataTransfer.setData(
              'text/plain',
              items.map((value) => this.getItemName(value)).join('\n'),
            )
          } catch {
            // Some environments keep the data store read-only.
          }
        }
        this.touch()
      },
      onDragEnd: () => {
        const source = this.dragSource
        const dropped = this.dropped
        this.endDrag()
        if (!dropped && source?.isConnected) {
          source.focus({ preventScroll: true })
        }
      },
    }
  }

  private endDrag() {
    if (!this.dragging && !this.dropTarget) {
      return
    }
    this.dragging = null
    this.dragSource = null
    this.dropTarget = null
    this.touch()
  }

  private setDropTarget(target: { value: unknown; position: GridListDropPosition } | null) {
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
   * The drop position by halves of the row: on the block axis in the vertical list, on the inline
   * axis (from the inline start, the right edge in right-to-left) in the horizontal list and the
   * wrapped layout.
   */
  private measureDrop(element: HTMLElement, event: DragEvent): GridListDropPosition {
    const params = this.getParams()
    const rect = element.getBoundingClientRect()
    const inline = params.layout === 'grid' || params.orientation === 'horizontal'
    const size = inline ? rect.width : rect.height
    const offset = inline
      ? params.direction === 'rtl'
        ? rect.right - event.clientX
        : event.clientX - rect.left
      : event.clientY - rect.top
    return getTreeDropPosition({ offset, size, acceptsInside: false }) as GridListDropPosition
  }

  // -------------------------------------------------------------------------------------------
  // Status
  // -------------------------------------------------------------------------------------------

  /** Registers the status region, which announcements are written into. */
  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  private announceEvent(announcement: GridListAnnouncement) {
    const params = this.getParams()
    this.status.announce(getGridListAnnouncement(announcement, params.labels, params.locale))
  }

  /** The props of the status region: polite, atomic and visually hidden, always mounted. */
  getStatusProps(): Props {
    return this.status.getStatusProps()
  }
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

export interface GridListRootPropsOptions {
  controller: GridListController
  id: string | undefined
  selectable: boolean
  multiple: boolean
  disabled: boolean
  /** The number of rows of a virtualized list. */
  rowCount?: number | undefined
}

/** The props of the grid element: ARIA and the keyboard. */
export function getGridListRootProps(options: GridListRootPropsOptions): Props {
  return {
    ...getGridListAriaProps(options),
    onKeyDown: options.controller.onKeyDown,
  }
}

export interface GridListItemPropsOptions {
  controller: GridListController
  id: string | undefined
  info: GridListItemInfo
  /** Whether the whole list is disabled: no row takes a tabindex then. */
  rootDisabled: boolean
  /** The zero-based position of a virtualized row. */
  index?: number | undefined
  /** The id of ItemText. */
  labelledBy: string | undefined
  /** The id of ItemDescription. */
  describedBy: string | undefined
}

/** The props of a row: ARIA, the roving tab stop and the press. */
export function getGridListItemProps(options: GridListItemPropsOptions): Props {
  const { controller, info } = options
  return {
    ...getGridListItemAriaProps({
      id: options.id,
      selectable: info.selectable,
      selected: info.selected,
      disabled: info.disabled,
      index: options.index,
      labelledBy: options.labelledBy,
      describedBy: options.describedBy,
    }),
    tabIndex: options.rootDisabled ? undefined : info.tabStop ? 0 : -1,
    onClick(event: any) {
      controller.onItemClick(event.currentTarget, event)
    },
  }
}

/** The props of ItemContent: the row's one cell. */
export function getGridListItemContentProps(): Props {
  return { role: 'gridcell' }
}

/** The event details of a value change: `pointer` for a press, `keyboard` for a key. */
export function createGridListChangeDetails(reason: GridListCommitReason, event: Event) {
  return createChangeEventDetails(reason === 'pointer' ? REASONS.pointer : REASONS.keyboard, event)
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

const NAME_WARNING =
  'A Grid List has no accessible name. Add `aria-label` or `aria-labelledby` to ' +
  '<GridList.Root> so screen readers can announce it.'

/** The development warning for a list without an accessible name, a tick after mount. */
export class GridListNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the list (aria-label, aria-labelledby). */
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

/** The development warnings of the root's props: the wrapped virtualized layout needs `columns`. */
export function checkGridListProps(options: {
  virtualized: boolean
  layout: GridListLayout
  columns: number | undefined
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.virtualized && options.layout === 'grid' && options.columns == null) {
    warn(
      '<GridList.Root virtualized layout="grid"> needs `columns`. The column count is ' +
        'measured from the rendered rows, which a virtualized list does not all render, so ' +
        'Up and Down land on the wrong rows. Pass the column count as `columns`.',
    )
  }
}

/**
 * The development warnings of a mounted row: exactly one ItemContent as its only element child,
 * and an `index` in a virtualized list.
 */
export function checkGridListItem(options: {
  element: HTMLElement
  virtualized: boolean
  index: number | undefined
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  const children = Array.from(options.element.children)
  if (children.length !== 1 || children[0].getAttribute('role') !== 'gridcell') {
    warn(
      'A <GridList.Item> must have exactly one <GridList.ItemContent> as its only child. A ' +
        "grid list row has one cell; put the row's text and controls inside ItemContent.",
    )
  }
  if (options.virtualized && options.index == null) {
    warn(
      'A <GridList.Item> in a virtualized list has no `index`. The list finds a row by its ' +
        "position in `items`; pass the row's index as `index`.",
    )
  }
}

/** The development warning for a Group in a virtualized list. */
export function checkGridListGroup(virtualized: boolean) {
  if (process.env.NODE_ENV === 'production' || !virtualized) {
    return
  }
  warn(
    '<GridList.Group> is not supported in a virtualized list. A virtualizer renders a flat ' +
      'run of rows, so a group would hold the wrong ones; render the rows without groups.',
  )
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
type GridListReason = typeof REASONS.pointer | typeof REASONS.keyboard
type GridListActionsRef =
  | { current: GridListActions | null }
  | ((value: GridListActions | null) => void)
  | null
  | undefined

/** What `actionsRef` holds. */
export interface GridListActions {
  startMove(): void
  completeMove(target: unknown, position: GridListDropPosition): boolean
  cancelMove(): void
}

const gridListOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown, GridListReason>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard],
    doc: 'The selected value. Use when controlled.\nAn array when `multiple` is `true`.',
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
    doc: 'Whether the last selected row of a `multiple` list cannot be deselected.',
  }),
  selectOnPress: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether a press on a selectable row selects it.',
  }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to determine if an item value matches the current value.',
  }),
  layout: /* @__PURE__ */ opt.enum(['list', 'grid'] as const, {
    default: 'list',
    doc: 'How the rows are laid out.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal'] as const, {
    default: 'vertical',
    doc: 'The orientation of `layout="list"`.',
  }),
  columns: /* @__PURE__ */ opt.number({ doc: 'The column count of `layout="grid"`.' }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the arrow keys wrap from the last row to the first and back.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  highlightedValue: /* @__PURE__ */ opt.value<unknown>({ doc: 'The value of the focused row.' }),
  onHighlightChange: /* @__PURE__ */ opt.callback<(value: unknown) => void>({
    doc: 'Event handler called when the current row changes.',
  }),
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({
    doc: 'Every item of the list in order, mounted or not.',
  }),
  virtualized: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the app renders only some rows (a virtualizer), each with its `index`.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'Converts an item of `items` to its typeahead text.',
  }),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any) => boolean>({
    doc: 'Whether an item of `items` is disabled, for rows that are not mounted.',
  }),
  onItemHighlighted: /* @__PURE__ */ opt.callback<
    (item: unknown, eventDetails: GridListHighlightDetails) => void
  >({ doc: 'Virtualized only: called when keyboard navigation targets a row.' }),
  allowMove: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether rows can be moved.',
  }),
  canMove: /* @__PURE__ */ opt.callback<(details: GridListMoveDetails) => boolean>({
    doc: 'Whether a move may happen.',
  }),
  onItemMove: /* @__PURE__ */ opt.callback<
    (details: GridListMoveDetails, eventDetails: ChangeEventDetails<GridListMoveReason>) => void
  >({ doc: 'Called with a move.' }),
  actionsRef: /* @__PURE__ */ opt.value<GridListActionsRef>({
    doc: 'A ref to start, complete and cancel a move from the app.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<GridListLabels> | undefined>({
    doc: 'The texts of the status region.',
  }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export type GridListOptions = ResolvedOptions<typeof gridListOptions>

/**
 * A row as the parts inside it read it: its key and own props. The renderer gives each part
 * placed in an Item this object as its `row` prop.
 */
export interface GridListRow {
  readonly key: string
  readonly value: unknown
  readonly disabled: boolean
  readonly selectable: boolean
}

/** The elements of the parts inside the rows and the groups, by the Item's or Group's key. */
export interface GridListParts {
  readonly items: Map<string, HTMLElement>
  readonly texts: Map<string, HTMLElement>
  readonly descriptions: Map<string, HTMLElement>
  readonly contents: Map<string, HTMLElement>
  readonly handles: Map<string, number>
  readonly groupLabels: Map<string, HTMLElement>
}

/** The instance's controller, made with the state so the server renders from the options. */
export interface GridListBox {
  controller: GridListController | undefined
  view: () => { state: GridListView; options: GridListOptions }
  live: boolean
  parts: GridListParts
  registry: VirtualizerRegistry | undefined
  commit: ((next: unknown, reason: GridListCommitReason, event: Event) => boolean) | undefined
  bump: (() => void) | undefined
}

/** The state as the attributes read it. */
export interface GridListView {
  readonly value: unknown
  /** Raised each time the controller's state or the mounted parts change. */
  readonly revision: number
  /** Whether the Root is bound: before it, the list is never empty (the server's markup). */
  readonly mounted: boolean
  /** Whether an enabled Virtualizer is registered with the list. */
  readonly hostActive: boolean
  readonly box: GridListBox
}

export interface GridListApi {
  readonly controller: GridListController
  /** The list's Virtualizer registry, which a renderer's Virtualizer host channel shares. */
  readonly virtualizer: VirtualizerRegistry
  attachRoot(element: HTMLElement, part: PartContext): () => void
}

const EMPTY_VALUES: readonly unknown[] = []
const comparerOf = (options: GridListOptions) => options.isItemEqualToValue ?? defaultItemEquality
const selectionOf = (state: GridListView, options: GridListOptions) =>
  state.value ?? (options.multiple ? EMPTY_VALUES : null)
/** Whether the list works on `items` by index. */
const isVirtualized = (state: GridListView, options: GridListOptions) =>
  options.virtualized || state.hostActive

const labelCache = new WeakMap<object, GridListLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getGridListLabels(undefined)
const labelsOf = (options: GridListOptions) => {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let merged = labelCache.get(labels)
  if (!merged) labelCache.set(labels, (merged = getGridListLabels(labels)))
  return merged
}

function paramsOf(box: GridListBox): GridListControllerParams {
  const { state, options } = box.view()
  return {
    selectable: options.selectable,
    multiple: options.multiple,
    disallowEmptySelection: options.disallowEmptySelection,
    selectOnPress: options.selectOnPress,
    disabled: options.disabled,
    layout: options.layout,
    orientation: options.orientation,
    columns: options.columns,
    loopFocus: options.loopFocus,
    direction: options.direction,
    allowMove: options.allowMove,
    isItemEqualToValue: comparerOf(options),
    items: options.items,
    virtualized: isVirtualized(state, options),
    itemToStringLabel: options.itemToStringLabel,
    isItemDisabled: options.isItemDisabled,
    labels: labelsOf(options),
    canMove: options.canMove,
    onItemMove: options.onItemMove,
    onItemHighlighted: box.registry
      ? withVirtualizerHighlight(box.registry, options.onItemHighlighted)
      : options.onItemHighlighted,
    onHighlightChange: options.onHighlightChange,
    getValue: () => {
      const current = box.view()
      return selectionOf(current.state, current.options)
    },
    commit: (next, reason, event) => box.commit?.(next, reason, event) ?? false,
    onStateChange: () => box.bump?.(),
  }
}

/**
 * The instance's controller, made with its state so the server renders its first state too. Reads
 * what the controller's answers depend on, so a part re-renders when one changes.
 */
function controllerOf(state: GridListView, options: GridListOptions) {
  void [state.revision, state.value, state.hostActive, state.mounted]
  void [options.selectable, options.multiple, options.disabled, options.isItemEqualToValue]
  void [options.items, options.virtualized, options.allowMove, options.isItemDisabled]
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new GridListController(() => paramsOf(box))
  return box.controller
}

const NO_ROW: GridListRow = { key: '', value: undefined, disabled: false, selectable: false }

function infoOf(state: GridListView, options: GridListOptions, row: GridListRow | undefined) {
  const current = row ?? NO_ROW
  return controllerOf(state, options).getItemInfo(current.value, {
    disabled: current.disabled,
    selectable: current.selectable,
  })
}

/** What a row and the parts inside it render: the controller's answer for the row's value. */
export const getGridListRowInfo = infoOf

const rowOf = (props: {
  key?: unknown
  value?: unknown
  disabled?: boolean | undefined
  selectable?: boolean | undefined
}): GridListRow => ({
  key: String(props.key ?? ''),
  value: props.value,
  disabled: props.disabled ?? false,
  selectable: props.selectable ?? true,
})

const isEmpty = (state: GridListView, options: GridListOptions) =>
  controllerOf(state, options).isEmpty(state.mounted)

const isMoving = (state: GridListView, options: GridListOptions) =>
  controllerOf(state, options).isMoving()

const partsOf = (state: GridListView) => {
  void state.revision
  return state.box.parts
}

const flag = (value: unknown) => (value ? '' : undefined)

const setRef = (ref: GridListActionsRef, value: GridListActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

function createApi(context: Context<any, any>): GridListApi {
  const { instance } = context
  const state = () => context.state as GridListView
  const options = () => context.options as GridListOptions
  const box = state().box
  const virtualizer = (box.registry ??= createVirtualizerRegistry())
  box.view = () => ({ state: state(), options: options() })
  box.live = true
  box.bump = () => context.set('revision', state().revision + 1)
  box.commit = (next, reason, event) => {
    const details = createGridListChangeDetails(reason, event)
    ;(context.change as (key: string, value: unknown, init: object) => boolean)('value', next, {
      reason: details.reason,
      event,
      shared: details,
    })
    return !details.isCanceled
  }
  const controller = controllerOf(state(), options())
  const syncHost = () => context.set('hostActive', virtualizer.isActive())
  context.own(virtualizer.subscribe(syncHost))
  if (virtualizer.isActive()) syncHost()
  const actions: GridListActions = {
    startMove: () => controller.startMove(),
    completeMove: (target, position) => controller.completeMove(target, position),
    cancelMove: () => controller.cancelMove(),
  }
  return {
    controller,
    virtualizer,
    attachRoot(element, part) {
      const nameCheck = new GridListNameCheck()
      controller.setRootElement(element)
      const stopMoves = watchItemMoves(element, () => controller.itemChanged())
      context.set('mounted', true)
      let highlighted = options().highlightedValue
      controller.highlightValue(highlighted)
      let ref = options().actionsRef
      setRef(ref, actions)
      let checked: unknown[] = []
      const check = () => {
        const current = options()
        const next = [isVirtualized(state(), current), current.layout, current.columns]
        if (next.every((entry, index) => Object.is(entry, checked[index]))) return
        checked = next
        checkGridListProps({
          virtualized: next[0] as boolean,
          layout: current.layout,
          columns: current.columns,
        })
      }
      check()
      const name = () => {
        const props = part.props as { 'aria-label'?: string; 'aria-labelledby'?: string }
        nameCheck.check(props['aria-labelledby'] ?? props['aria-label'])
      }
      name()
      const stopProps = part.watchProps?.(name)
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const current = view.options as GridListOptions
        void [current.layout, current.columns, current.virtualized, view.state.hostActive]
        queueMicrotask(() => instance.destroyed || check())
        if (!Object.is(current.highlightedValue, highlighted)) {
          highlighted = current.highlightedValue
          // Rows register while the tree commits; the move waits for them.
          queueMicrotask(() => instance.destroyed || controller.highlightValue(highlighted))
        }
        if (current.actionsRef !== ref) {
          setRef(ref, null)
          ref = current.actionsRef
          setRef(ref, actions)
        }
      })
      return () => {
        stopMoves?.()
        stop()
        stopProps?.()
        setRef(ref, null)
        nameCheck.dispose()
        controller.setRootElement(null)
        controller.dispose()
      }
    },
  }
}

const apis = new WeakMap<AnyInstance, GridListApi>()
const apiOf = (part: { api: unknown }) => part.api as GridListApi

/** Keeps the element of a part placed in a row or a group by its owner's key; bumps when told. */
function keep(
  state: GridListView,
  map: Map<string, HTMLElement>,
  owner: string,
  element: HTMLElement,
  part: PartContext,
  bump: boolean,
) {
  map.set(owner, element)
  let id = element.id
  if (bump) state.box.bump?.()
  const stop = part.watchProps?.(() => {
    if (bump && element.id !== id) {
      id = element.id
      state.box.bump?.()
    }
  })
  return () => {
    stop?.()
    if (map.get(owner) === element) {
      map.delete(owner)
      if (bump) state.box.bump?.()
    }
  }
}

const DRAG_HANDLERS: Record<string, string> = {
  dragstart: 'onDragStart',
  dragend: 'onDragEnd',
  dragover: 'onDragOver',
  dragleave: 'onDragLeave',
  drop: 'onDrop',
}

const callDrag = (props: Props, type: string, event: Event, element: Element) => {
  const handler = props[DRAG_HANDLERS[type]]
  if (typeof handler === 'function') handler(eventAt(event, element))
}

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

/** The part's key: a Root holds any number of rows, groups and the parts inside them. */
const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })
/** The row a part is placed in, from the renderer. */
const rowProp = () => /* @__PURE__ */ opt.value<GridListRow | undefined>({ internal: true })

type RowProps = { row?: GridListRow | undefined }
type RowView = GridListView
type RowOptions = GridListOptions

/** The row's state and its data attributes, which ItemContent shares. */
const rowAttrs = (rowOfProps: (props: any) => GridListRow | undefined) => ({
  'data-selected': (state: RowView, options: RowOptions, props: any) =>
    flag(infoOf(state, options, rowOfProps(props)).selected),
  'data-highlighted': (state: RowView, options: RowOptions, props: any) =>
    flag(infoOf(state, options, rowOfProps(props)).highlighted),
  'data-disabled': (state: RowView, options: RowOptions, props: any) =>
    flag(infoOf(state, options, rowOfProps(props)).disabled),
  'data-moving': (state: RowView, options: RowOptions, props: any) =>
    flag(infoOf(state, options, rowOfProps(props)).moving),
  'data-drop-target': (state: RowView, options: RowOptions, props: any) =>
    infoOf(state, options, rowOfProps(props)).dropTarget ?? undefined,
  'data-dragging': (state: RowView, options: RowOptions, props: any) =>
    flag(infoOf(state, options, rowOfProps(props)).dragging),
})
const rowState = (state: RowView, options: RowOptions, row: GridListRow | undefined) => {
  const info = infoOf(state, options, row)
  return {
    selected: info.selected,
    highlighted: info.highlighted,
    disabled: info.disabled,
    moving: info.moving,
    dropTarget: info.dropTarget,
    dragging: info.dragging,
  }
}
const rowOfPart = (props: RowProps) => props.row

/** Whether a row can be dragged by its body: moves on, the list enabled and no ItemHandle. */
const isRowDraggable = (state: RowView, options: RowOptions, key: string) =>
  options.allowMove && !options.disabled && !partsOf(state).handles.get(key)

/**
 * Grid List as a primitive (01 · The primitive): the Root is the grid of keyed Items, each with
 * its one ItemContent (the gridcell) and the ItemText, ItemDescription, ItemIndicator and
 * ItemHandle inside it; keyed Groups with their GroupLabel; the Empty part while no row is
 * mounted; and the status region after the Root. `GridListController` is its runtime, one per
 * instance, made with the state so the server renders from the options alone: the Root's `bind`
 * gives it the element, and the Items register with it on theirs. A part placed in an Item gets
 * the Item's `GridListRow` as its `row` prop from the renderer, a GroupLabel its Group's key as
 * `group`. The api's `virtualizer` is the registry a renderer's Virtualizer host channel shares.
 */
export const gridListPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'grid-list',
  options: gridListOptions,
  uses: [keysAfterRows],
  state: () => ({
    revision: 0,
    mounted: false,
    hostActive: false,
    box: {
      controller: undefined,
      view: undefined as never,
      live: false,
      parts: {
        items: new Map(),
        texts: new Map(),
        descriptions: new Map(),
        contents: new Map(),
        handles: new Map(),
        groupLabels: new Map(),
      },
      registry: undefined,
      commit: undefined,
      bump: undefined,
    } as GridListBox,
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
        /** The Root's name, which the development check reads. */
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'grid',
        'aria-multiselectable': (_, options) =>
          options.selectable && options.multiple ? 'true' : undefined,
        'aria-disabled': (_, options) => (options.disabled ? 'true' : undefined),
        'aria-rowcount': (state, options) =>
          isVirtualized(state as RowView, options) && options.items
            ? String(options.items.length)
            : undefined,
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'data-layout': (_, options) => options.layout,
        'data-orientation': (_, options) => options.orientation,
        'data-multiple': (_, options) => flag(options.multiple),
        'data-selectable': (_, options) => flag(options.selectable),
        'data-disabled': (_, options) => flag(options.disabled),
        'data-empty': (state, options) => flag(isEmpty(state as RowView, options)),
        'data-moving': (state, options) => flag(isMoving(state as RowView, options)),
      },
      on: {
        keydown: (event, part) => apiOf(part).controller.onKeyDown(eventAt(event, part.el)),
      },
      bind: (el, part) => apiOf(part).attachRoot(el as HTMLElement, part as never),
      state: (state, options) => ({
        layout: options.layout,
        orientation: options.orientation,
        multiple: options.multiple,
        selectable: options.selectable,
        disabled: options.disabled,
        empty: isEmpty(state as RowView, options),
        moving: isMoving(state as RowView, options),
      }),
    }),
    item: slot({
      props: {
        key: keyProp(),
        value: /* @__PURE__ */ opt.value<unknown>({
          doc: 'A unique value that identifies this row.',
        }),
        label: /* @__PURE__ */ opt.string({
          doc: 'Overrides the text that typeahead matches and the announcements read.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component should ignore user interaction.',
        }),
        selectable: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the row can be selected, in a list that is `selectable`.',
        }),
        onAction: /* @__PURE__ */ opt.callback<(eventDetails: GridListActionDetails) => void>({
          doc: 'Called when the row is activated.',
        }),
        index: /* @__PURE__ */ opt.number({ doc: 'Virtualized only: the position of the row.' }),
      },
      attrs: {
        id: (_, __, props) => `base-ui-${String(props.key)}`,
        role: 'row',
        'aria-selected': (state, options, props) => {
          const info = infoOf(state as RowView, options, rowOf(props))
          return info.selectable ? String(info.selected) : undefined
        },
        'aria-disabled': (state, options, props) =>
          infoOf(state as RowView, options, rowOf(props)).disabled ? 'true' : undefined,
        'aria-rowindex': (state, options, props) =>
          isVirtualized(state as RowView, options) && props.index != null
            ? String(props.index + 1)
            : undefined,
        'aria-labelledby': (state, _, props) =>
          partsOf(state as RowView).texts.get(String(props.key))?.id || undefined,
        'aria-describedby': (state, _, props) =>
          partsOf(state as RowView).descriptions.get(String(props.key))?.id || undefined,
        tabindex: (state, options, props) =>
          options.disabled
            ? undefined
            : infoOf(state as RowView, options, rowOf(props)).tabStop
              ? '0'
              : '-1',
        draggable: (state, options, props) =>
          isRowDraggable(state as RowView, options, String(props.key)) ? 'true' : undefined,
        ...rowAttrs(rowOf),
      },
      on: {
        click: (event, part) =>
          apiOf(part).controller.onItemClick(part.el as HTMLElement, eventAt(event, part.el)),
        ...Object.fromEntries(
          Object.keys(DRAG_HANDLERS).map((type) => [
            type,
            (event: Event, part: PartContext) => {
              const element = part.el as HTMLElement
              const key = String((part.props as { key?: string }).key)
              const hasHandle = Boolean((part.state as RowView).box.parts.handles.get(key))
              callDrag(
                apiOf(part).controller.getItemDragProps(() => element, hasHandle),
                type,
                event,
                element,
              )
            },
          ]),
        ),
      },
      bind: (el, part) => {
        const element = el as HTMLElement
        const { controller } = apiOf(part)
        const { box } = part.state as RowView
        const props = () =>
          part.props as {
            key?: string
            value?: unknown
            label?: string
            disabled?: boolean
            selectable?: boolean
            index?: number
            onAction?: GridListItemMeta['onAction']
          }
        const key = String(props().key)
        const meta = (): GridListItemMeta => {
          const current = props()
          const row = rowOf(current)
          return {
            value: row.value,
            disabled: row.disabled,
            selectable: row.selectable,
            index: current.index,
            label: current.label,
            hasHandle: Boolean(box.parts.handles.get(key)),
            getText: () =>
              box.parts.texts.get(key)?.textContent ??
              box.parts.contents.get(key)?.textContent ??
              '',
            getContent: () => box.parts.contents.get(key) ?? null,
            onAction: current.onAction,
          }
        }
        box.parts.items.set(key, element)
        const unregister = controller.registerItem(element, meta)
        const virtualized = () => isVirtualized(part.state as RowView, part.options as RowOptions)
        const signature = () => {
          const current = props()
          return [current.value, current.disabled, current.selectable, current.index, current.label]
        }
        let last = signature()
        let checked = [virtualized(), props().index]
        checkGridListItem({ element, virtualized: virtualized(), index: props().index })
        const stop = part.watchProps?.(() => {
          const next = signature()
          if (!next.every((entry, index) => Object.is(entry, last[index]))) {
            last = next
            controller.itemChanged()
          }
          const check = [virtualized(), props().index]
          if (!check.every((entry, index) => Object.is(entry, checked[index]))) {
            checked = check
            checkGridListItem({ element, virtualized: virtualized(), index: props().index })
          }
        })
        return () => {
          stop?.()
          unregister()
          if (box.parts.items.get(key) === element) box.parts.items.delete(key)
        }
      },
      state: (state, options, props) => rowState(state as RowView, options, rowOf(props)),
    }),
    itemContent: slot({
      props: { key: keyProp(), row: rowProp() },
      attrs: { role: 'gridcell', ...rowAttrs(rowOfPart) },
      bind: (el, part) => {
        const row = rowOfPart(part.props as RowProps)
        if (!row) return undefined
        return keep(
          part.state as RowView,
          (part.state as RowView).box.parts.contents,
          row.key,
          el as HTMLElement,
          part,
          false,
        )
      },
      state: (state, options, props) => rowState(state as RowView, options, rowOfPart(props)),
    }),
    itemText: slot({
      props: { key: keyProp(), row: rowProp() },
      attrs: { id: (_, __, props) => `base-ui-${String(props.key)}` },
      bind: (el, part) => {
        const row = rowOfPart(part.props as RowProps)
        if (!row) return undefined
        return keep(
          part.state as RowView,
          (part.state as RowView).box.parts.texts,
          row.key,
          el as HTMLElement,
          part,
          true,
        )
      },
    }),
    itemDescription: slot({
      props: { key: keyProp(), row: rowProp() },
      attrs: { id: (_, __, props) => `base-ui-${String(props.key)}` },
      bind: (el, part) => {
        const row = rowOfPart(part.props as RowProps)
        if (!row) return undefined
        return keep(
          part.state as RowView,
          (part.state as RowView).box.parts.descriptions,
          row.key,
          el as HTMLElement,
          part,
          true,
        )
      },
    }),
    itemIndicator: slot({
      props: {
        key: keyProp(),
        row: rowProp(),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the HTML element in the DOM when the row is not selected.',
        }),
        transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
          internal: true,
          doc: "The indicator's enter or exit (the renderer fills it and keeps it mounted meanwhile).",
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        'data-selected': (state, options, props) =>
          flag(infoOf(state as RowView, options, props.row).selected),
        'data-starting-style': (_, __, props) => flag(props.transitionStatus === 'starting'),
        'data-ending-style': (_, __, props) => flag(props.transitionStatus === 'ending'),
      },
      on: {
        click: (event, part) => {
          const row = rowOfPart(part.props as RowProps)
          const item = row ? ((part.state as RowView).box.parts.items.get(row.key) ?? null) : null
          apiOf(part).controller.onIndicatorPress(item, eventAt(event, part.el))
        },
      },
      present: (state, options, props) =>
        Boolean(props.keepMounted) || infoOf(state as RowView, options, props.row).selected,
      state: (state, options, props) => ({
        selected: infoOf(state as RowView, options, props.row).selected,
        transitionStatus: props.transitionStatus,
      }),
    }),
    itemHandle: slot({
      props: { key: keyProp(), row: rowProp() },
      attrs: {
        'aria-hidden': 'true',
        draggable: (_, options) => (options.allowMove && !options.disabled ? 'true' : undefined),
        'data-dragging': (state, options, props) =>
          flag(infoOf(state as RowView, options, props.row).dragging),
        'data-disabled': (state, options, props) =>
          flag(infoOf(state as RowView, options, props.row).disabled),
      },
      on: {
        dragstart: (event, part) => handleDrag(part, 'dragstart', event),
        dragend: (event, part) => handleDrag(part, 'dragend', event),
      },
      bind: (_, part) => {
        const row = rowOfPart(part.props as RowProps)
        if (!row) return undefined
        const { box } = part.state as RowView
        const { controller } = apiOf(part)
        const change = (delta: number) => {
          const count = (box.parts.handles.get(row.key) ?? 0) + delta
          if (count > 0) box.parts.handles.set(row.key, count)
          else box.parts.handles.delete(row.key)
          controller.itemChanged()
          box.bump?.()
        }
        change(1)
        return () => change(-1)
      },
      state: (state, options, props) => {
        const info = infoOf(state as RowView, options, props.row)
        return { dragging: info.dragging, disabled: info.disabled }
      },
    }),
    group: slot({
      props: { key: keyProp() },
      attrs: {
        role: 'rowgroup',
        'aria-labelledby': (state, _, props) =>
          partsOf(state as RowView).groupLabels.get(String(props.key))?.id || undefined,
        'data-disabled': (_, options) => flag(options.disabled),
      },
      bind: (_, part) => {
        checkGridListGroup(isVirtualized(part.state as RowView, part.options as RowOptions))
      },
      state: (_, options) => ({ disabled: options.disabled }),
    }),
    groupLabel: slot({
      props: {
        key: keyProp(),
        /** The key of the Group the label names, from the renderer. */
        group: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_, __, props) => `base-ui-${String(props.key)}`,
        'aria-hidden': 'true',
      },
      bind: (el, part) => {
        const group = (part.props as { group?: string }).group
        if (group === undefined) return undefined
        return keep(
          part.state as RowView,
          (part.state as RowView).box.parts.groupLabels,
          group,
          el as HTMLElement,
          part,
          true,
        )
      },
    }),
    empty: slot({ present: (state, options) => isEmpty(state as RowView, options), instant: true }),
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

function handleDrag(part: PartContext, type: string, event: Event) {
  const row = rowOfPart(part.props as RowProps)
  const { box } = part.state as RowView
  const item = () => (row ? (box.parts.items.get(row.key) ?? null) : null)
  callDrag(apiOf(part).controller.getHandleDragProps(item), type, event, part.el)
}

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const gridListTags = {
  root: 'div',
  item: 'div',
  itemContent: 'div',
  itemText: 'span',
  itemDescription: 'span',
  itemIndicator: 'span',
  itemHandle: 'span',
  group: 'div',
  groupLabel: 'div',
  empty: 'div',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const gridListSamples = {
  value: [null, 'b'],
  defaultValue: [undefined, 'c'],
}

const gridListRow = (name: string, index: number): PartNode => ({
  part: 'Item',
  when: '!empty',
  keep: true,
  props: { value: name, ...(index === 0 ? {} : { disabled: false }) },
  bind: index === 0 ? { disabled: { when: 'itemDisabled', value: true, otherwise: false } } : {},
  children: [
    {
      part: 'ItemContent',
      children: [
        { part: 'ItemHandle' },
        { part: 'ItemIndicator', children: ['✓'] },
        { part: 'ItemText', children: [name] },
        { part: 'ItemDescription', children: [`${name} file`] },
        { part: 'button', props: { type: 'button' }, children: ['Open'] },
      ],
    },
  ],
})

export const gridListTree: PartTree = {
  component: 'GridList',
  root: {
    part: 'Root',
    props: { 'aria-label': 'Files' },
    options: true,
    bind: {
      multiple: 'multiple',
      value: { from: 'value', list: ['multiple', '!value=null'] },
      defaultValue: { from: 'defaultValue', list: ['multiple', '!defaultValue=null'] },
    },
    handlers: { onValueChange: 'value?' },
    children: [
      {
        part: 'Group',
        when: 'grouped',
        children: [
          { part: 'GroupLabel', children: ['Recent'] },
          ...['a', 'b', 'c'].map(gridListRow),
        ],
      },
      { part: 'Empty', children: ['No files'] },
    ],
  },
}
