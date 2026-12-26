import { composingKey } from './popups/event'
import {
  compareItemEquality,
  getListboxRangeValue,
  getListboxTargetIndex,
  getListboxToggleAllValue,
  getListboxValueAfterPress,
} from '@hamur/ui-core'
import type { ItemEqualityComparer, ListboxMove, ListboxOrientation } from '@hamur/ui-core'
import { keyed } from '@hamur/ui-core/primitive/index'
import type { Behavior, KeyedInit, PartContext } from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { enqueueFocus } from './popups/enqueueFocus'
import { Typeahead } from './popups/typeahead'
import { Timeout } from './popups/timeout'

/** What caused a value change: a click, or a key. */
export type ListboxCommitReason = 'pointer' | 'keyboard'

/** Why the engine asks for an item to be scrolled to, or reports a highlight. */
export type ListboxHighlightReason = 'keyboard' | 'pointer' | 'none'

export interface ListboxHighlightDetails {
  reason: ListboxHighlightReason
  /** The index of the item in the collection. */
  index: number
  /** The event that caused it, `undefined` for reason `none`. */
  event: Event | undefined
}

export interface ListboxItemMeta {
  value: unknown
  disabled: boolean
  /** The position in `items`; found by value when `undefined`. Data collections only. */
  index?: number | undefined
  /** The text typeahead matches; the item's text content when `undefined`. */
  label?: string | null | undefined
}

/**
 * Where focus is while the list is navigated: `real` moves DOM focus to the highlighted item (the
 * roving tab stop of a Listbox, the items of a Select or Menu popup); `virtual` keeps it on the
 * owner (a Combobox input) and the highlight is `aria-activedescendant`.
 */
export type ListboxFocusMode = 'real' | 'virtual'

export interface ListboxEngineParams {
  multiple: boolean
  readOnly: boolean
  disabled: boolean
  orientation: ListboxOrientation
  loopFocus: boolean
  direction: 'ltr' | 'rtl'
  isItemEqualToValue: ItemEqualityComparer
  /** @default 'real' */
  focus?: ListboxFocusMode | undefined
  /**
   * Whether the engine moves the highlight on plain arrows, Home and End. Off where a roving
   * focus group does that for the mounted items (a Listbox); always on in `virtual` focus and for a
   * data collection.
   */
  navigate?: boolean | undefined
  /** Multiple only: the last selected item cannot be deselected. */
  disallowEmptySelection?: boolean | undefined
  /** Multiple only: whether Shift with a move, Space or a click selects a range. Default `true`. */
  ranges?: boolean | undefined
  /**
   * Whether the list selects: a press, Enter, Space, Ctrl/Cmd+A and Shift ranges are the engine's.
   * Off for a list that only navigates (a Menu): its items handle their own press.
   * @default true
   */
  select?: boolean | undefined
  /**
   * Real focus only: a key on the list element itself, outside any item, moves from before the
   * first item (a Menu popup that holds focus until an item is highlighted). `'within'` takes
   * the keys of any element inside the list too (a Menu's `list` part, content of its own).
   */
  keysFromList?: boolean | 'within' | undefined
  /**
   * Virtual focus with `loopFocus` only: an arrow past either end clears the highlight, handing
   * the keyboard back to the owner, before the next one wraps (a filterable Menu's input).
   */
  allowEscape?: boolean | undefined
  /**
   * `false` keeps the highlight when focus leaves the list (a filterable Menu's input).
   * `'microtask'` clears it in the microtask after focus moves to another element, unless focus
   * came back into the list, when React commits it: a focus guard that moves focus on within the
   * same task still finds the highlighted item tabbable (a Select popup). A blur to nothing (a
   * removed item) clears it at once.
   */
  leaveOnBlur?: boolean | 'microtask' | undefined
  /**
   * Keys the list's slot leaves to the element they come from, which runs `onKeyDown` itself (a
   * filterable Menu's input, whose own key handler a consumer can opt out of).
   */
  ownKeys?: ((event: KeyboardEvent) => boolean) | undefined
  /** The collection as data: every item, mounted or not. Only read when `virtualized`. */
  items?: readonly unknown[] | undefined
  /** Navigation, typeahead, ranges and select all work on `items` instead of the mounted parts. */
  virtualized?: boolean | undefined
  /** The typeahead text of an item of `items`; strings and numbers are their own text. */
  itemToStringLabel?: ((item: any) => string) | undefined
  /** Whether an item of `items` is disabled (a mounted item may also set its own `disabled`). */
  isItemDisabled?: ((item: any) => boolean) | undefined
  /**
   * Data collections only: navigation is about to highlight the item at `index`, which may not
   * be mounted. Scroll it into view; real focus follows when its part mounts.
   */
  onItemHighlighted?: ((value: unknown, details: ListboxHighlightDetails) => void) | undefined
  getValue(): unknown
  /** The number of registered items changed. */
  onItemsChange?: ((count: number) => void) | undefined
  /** The highlighted item changed; `null` when the highlight left the list. */
  onHighlightChange?: ((value: unknown) => void) | undefined
  /** Whether a new typeahead session starts after the selected item, as a Select's does. */
  typeaheadFromSelected?: boolean | undefined
  /**
   * Items typeahead passes over that navigation still lands on (a Select's disabled items). With
   * it, typeahead also matches hidden items: a closed Select's are mounted but hidden.
   */
  typeaheadSkips?: ((element: Element | null) => boolean) | undefined
  /**
   * Called with `onHighlightChange`, with what moved the highlight: a key, the pointer, or
   * nothing (a focus from elsewhere, the highlight leaving).
   */
  onHighlightCause?: ((value: unknown, details: ListboxHighlightCause) => void) | undefined
  /** Reports a new value; the owner builds the event details and commits unless canceled. */
  commit(value: unknown, reason: ListboxCommitReason, event: Event): void
}

export interface ListboxHighlightCause {
  reason: ListboxHighlightReason
  event: Event | undefined
}

/** A keyboard event as the renderers hand it over: native, or a wrapper with `nativeEvent`. */
export interface ListboxKeyboardEvent {
  key: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
  currentTarget?: EventTarget | null | undefined
  nativeEvent?: Event | undefined
  preventDefault(): void
  stopPropagation(): void
}

interface RegisteredItem {
  element: HTMLElement
  getMeta(): ListboxItemMeta
}

/** The items a navigation works on: the mounted parts in document order, or a data collection. */
interface ListboxView {
  count: number
  value(index: number): unknown
  disabled(index: number): boolean
  label(index: number): string
  /** The mounted element at the index, if any. */
  element(index: number): HTMLElement | null
  indexOf(element: HTMLElement): number
}

const NO_STORE = { select: () => null }
const NO_CAUSE = { reason: 'none' as const, event: undefined }

/** Where a Shift range started, the selection it started from, and (data) its index. */
interface Anchor {
  element: HTMLElement | null
  index: number
  value: unknown
  baseValue: unknown[]
}

/** A move of real focus that waits for an item to mount: a navigation target, or a remounting row. */
interface PendingFocus {
  index: number
  restore: boolean
}

const byDocumentOrder = (a: RegisteredItem, b: RegisteredItem) =>
  a.element === b.element
    ? 0
    : a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1

/**
 * The listbox engine (BN-451): highlight, typeahead, selection and real or virtual focus over a
 * collection that is data (`items`) or registered parts, shared by Listbox, Select, Combobox,
 * Autocomplete and Menu. It works on indexes: a data collection needs no mounted items, and
 * registered parts are sorted in document order when a navigation reads them.
 *
 * Items register their element and a getter for their current meta. Pressing an item (click,
 * Enter, Space) selects it, or toggles it in a multiple list; Shift+Arrow/Home/End and Shift+click
 * select ranges and Ctrl/Cmd+A toggles all in a multiple list; Page Up and Page Down move by a
 * page; typing a prefix highlights the next match. A target of a data collection that is not
 * mounted is handed to `onItemHighlighted` (the app scrolls it into view) and focused, in real
 * focus, when its part registers.
 */
export class ListboxEngine {
  private items = new Map<HTMLElement, RegisteredItem>()
  private typeahead: Typeahead
  private labels: Array<string | null> = []
  private elements: Array<HTMLElement | null> = []
  private focusedIndex = -1
  private selectedIndex: number | null = null
  private view: ListboxView | null = null
  private anchor: Anchor | null = null
  private highlighted: HTMLElement | null = null
  private highlightedAt = -1
  private pending: PendingFocus | null = null
  private pendingTimeout = new Timeout()
  /** Why the next real focus of an item happens: the move that focused it. */
  private cause: ListboxHighlightCause | null = null
  /** The items in document order, kept until a registration or a move in their subtree. */
  private ordered: RegisteredItem[] | null = null
  private orderObserver: MutationObserver | null = null

  constructor(private readonly getParams: () => ListboxEngineParams) {
    this.typeahead = new Typeahead(
      () => ({
        store: NO_STORE,
        open: false,
        listRef: { current: this.labels },
        elementsRef:
          this.isData() || this.getParams().typeaheadSkips ? undefined : { current: this.elements },
        activeIndex: this.focusedIndex,
        selectedIndex: this.selectedIndex,
        disabledIndices: (index: number) =>
          (this.view?.disabled(index) ?? false) ||
          Boolean(this.getParams().typeaheadSkips?.(this.elements[index] ?? null)),
        onMatch: (index: number, event: any) => {
          if (this.view) {
            this.goTo(this.view, index, 'keyboard', event?.nativeEvent ?? event)
          }
        },
        onTyping: undefined,
        resetMs: 750,
      }),
      -1,
    )
  }

  private isData() {
    const params = this.getParams()
    return !!params.virtualized && params.items != null
  }

  private isVirtualFocus() {
    return this.getParams().focus === 'virtual'
  }

  /** Registers an item element; returns the cleanup for when it unmounts. */
  registerItem = (element: HTMLElement, getMeta: () => ListboxItemMeta) => {
    const entry = { element, getMeta }
    this.items.set(element, entry)
    this.invalidateOrder()
    this.getParams().onItemsChange?.(this.items.size)
    if (this.pending) {
      // The inputs of an item are set, and the composite has indexed it, a tick after it exists.
      this.pendingTimeout.start(0, () => this.flushPending())
    }
    return () => {
      if (this.items.get(element) !== entry) {
        return
      }
      this.items.delete(element)
      this.invalidateOrder()
      const data = this.isData()
      // A virtualized row can unmount while a range is anchored on it, or while it holds focus.
      if (this.anchor?.element === element && !data) {
        this.anchor = null
      }
      if (this.highlighted === element) {
        this.highlighted = null
        // A move that is waiting for its target comes first: that row left because of it.
        if (data && !this.pending && !this.isVirtualFocus()) {
          this.pending = { index: this.highlightedAt, restore: true }
        }
      }
      this.getParams().onItemsChange?.(this.items.size)
    }
  }

  /** The number of registered items. */
  get size() {
    return this.items.size
  }

  /** The index of the highlighted item in the collection, `-1` when none. */
  get highlightedIndex() {
    if (this.highlighted && !this.isData()) {
      return this.createView().indexOf(this.highlighted)
    }
    return this.highlightedAt
  }

  /** The highlighted item's element, when it is mounted. */
  get highlightedElement() {
    return this.highlighted
  }

  /** Whether a typeahead session is in progress (Space then continues it). */
  get typing() {
    return this.typeahead.isTyping
  }

  /** True while the owner is destroyed: a key on its detached elements does nothing. */
  detached = false

  /** Stops the typing session. Items stay registered: their own cleanups remove them. */
  dispose() {
    this.typeahead.dispose()
    this.pendingTimeout.clear()
    this.anchor = null
    this.pending = null
    this.invalidateOrder()
  }

  /** The registered, connected items in document order. */
  getOrderedItems() {
    const ordered = this.ordered
    if (
      ordered &&
      !this.orderObserver?.takeRecords().length &&
      ordered.every((item) => item.element.isConnected)
    ) {
      return ordered.slice()
    }
    this.invalidateOrder()
    const list = Array.from(this.items.values()).filter((item) => item.element.isConnected)
    list.sort(byDocumentOrder)
    if (list.length === this.items.size) {
      this.keepOrder(list)
    }
    return list
  }

  private invalidateOrder() {
    this.ordered = null
    this.orderObserver?.disconnect()
  }

  /**
   * Keeps the sorted items while no node is added, removed or moved under their common ancestor:
   * a keyed list reorder moves the elements of mounted items without registering them again.
   */
  private keepOrder(list: RegisteredItem[]) {
    if (list.length === 0) {
      return
    }
    // The tree's own `contains`: a MutationObserver's subtree stops at a shadow root.
    let root: Node | null = list[0].element.parentNode
    for (const item of list) {
      while (root && !root.contains(item.element)) {
        root = root.parentNode
      }
    }
    if (!root) {
      return
    }
    const Observer = ownerWindow(list[0].element).MutationObserver
    this.orderObserver ??= new Observer(() => this.invalidateOrder())
    this.orderObserver.observe(root, { childList: true, subtree: true })
    this.ordered = list.slice()
  }

  /** The position of an item in `items`: its `index`, else found by value. */
  private resolveIndex(item: RegisteredItem) {
    const meta = item.getMeta()
    if (meta.index != null) {
      return meta.index
    }
    const params = this.getParams()
    return (params.items ?? []).findIndex((entry) =>
      compareItemEquality(entry, meta.value, params.isItemEqualToValue),
    )
  }

  /**
   * `aria-posinset` and `aria-setsize` of an item. A data collection knows both from `items`;
   * `index` and `count` override them (and are all a list without `items` has).
   */
  getItemPosition(value: unknown, index: number | undefined, count: number | undefined) {
    const params = this.getParams()
    if (!this.isData()) {
      return { index, count }
    }
    const items = params.items!
    return {
      index:
        index ??
        items.findIndex((entry) => compareItemEquality(entry, value, params.isItemEqualToValue)),
      count: count ?? items.length,
    }
  }

  private createView(): ListboxView {
    const params = this.getParams()
    if (!this.isData()) {
      const ordered = this.getOrderedItems()
      return {
        count: ordered.length,
        value: (index) => ordered[index].getMeta().value,
        disabled: (index) => ordered[index].getMeta().disabled,
        label: (index) =>
          ordered[index].getMeta().label ?? ordered[index].element.textContent?.trim() ?? '',
        element: (index) => ordered[index]?.element ?? null,
        indexOf: (element) => ordered.findIndex((item) => item.element === element),
      }
    }
    const items = params.items!
    const mounted = new Map<number, RegisteredItem>()
    for (const item of this.items.values()) {
      if (item.element.isConnected) {
        mounted.set(this.resolveIndex(item), item)
      }
    }
    return {
      count: items.length,
      value: (index) => items[index],
      disabled: (index) =>
        Boolean(mounted.get(index)?.getMeta().disabled) ||
        Boolean(params.isItemDisabled?.(items[index])),
      label: (index) => {
        const item = items[index]
        if (params.itemToStringLabel) {
          return params.itemToStringLabel(item)
        }
        return typeof item === 'string' || typeof item === 'number' ? String(item) : ''
      },
      element: (index) => mounted.get(index)?.element ?? null,
      indexOf: (element) => {
        const item = this.items.get(element)
        return item ? this.resolveIndex(item) : -1
      },
    }
  }

  /** The registered item the event target is, or is inside of. */
  private findItem(target: EventTarget | null): RegisteredItem | undefined {
    let node = target as Node | null
    while (node) {
      const item = this.items.get(node as HTMLElement)
      if (item) {
        return item
      }
      node = node.parentNode
    }
    return undefined
  }

  private setAnchor(view: ListboxView, index: number, baseValue: unknown[]) {
    this.anchor = { element: view.element(index), index, value: view.value(index), baseValue }
  }

  private anchorIndex(view: ListboxView) {
    const anchor = this.anchor
    if (!anchor) {
      return -1
    }
    if (this.isData()) {
      return this.getItemPosition(anchor.value, undefined, undefined).index ?? -1
    }
    return anchor.element ? view.indexOf(anchor.element) : anchor.index
  }

  /**
   * Presses the item (click, Enter or Space): selects it, or toggles it in a multiple list.
   * Shift+click selects the range from the anchor.
   */
  pressItem(element: HTMLElement, event: Event) {
    if (this.getParams().select === false) {
      return
    }
    const view = this.createView()
    this.pressIndex(view, view.indexOf(element), event)
  }

  private pressIndex(view: ListboxView, index: number, event: Event) {
    const params = this.getParams()
    if (index < 0 || index >= view.count || params.disabled || params.readOnly) {
      return
    }
    if (view.disabled(index)) {
      return
    }
    const reason: ListboxCommitReason = event.type === 'click' ? 'pointer' : 'keyboard'

    if (
      params.multiple &&
      params.ranges !== false &&
      event.type === 'click' &&
      (event as MouseEvent).shiftKey &&
      this.anchor
    ) {
      this.selectRange(index, reason, event, view)
      return
    }

    const result = getListboxValueAfterPress({
      multiple: params.multiple,
      value: params.getValue(),
      itemValue: view.value(index),
      comparer: params.isItemEqualToValue,
    })
    if (
      result &&
      params.multiple &&
      params.disallowEmptySelection &&
      Array.isArray(result.value) &&
      result.value.length === 0
    ) {
      return
    }
    // The pressed item starts a new range, from the selection after the press.
    this.setAnchor(
      view,
      index,
      Array.isArray(result?.value) ? result.value : toArray(params.getValue()),
    )
    if (result) {
      params.commit(result.value, reason, event)
    }
  }

  /** Selects the range from the anchor to `targetIndex`, on top of the selection it started from. */
  private selectRange(
    targetIndex: number,
    reason: ListboxCommitReason,
    event: Event,
    view: ListboxView,
    from = targetIndex,
  ) {
    const params = this.getParams()
    let anchorIndex = this.anchorIndex(view)
    if (anchorIndex === -1) {
      this.setAnchor(view, from, toArray(params.getValue()))
      anchorIndex = from
    }
    params.commit(
      getListboxRangeValue({
        baseValue: this.anchor?.baseValue ?? toArray(params.getValue()),
        itemValues: Array.from({ length: view.count }, (_, index) => view.value(index)),
        disabled: Array.from({ length: view.count }, (_, index) => view.disabled(index)),
        anchorIndex,
        targetIndex,
        comparer: params.isItemEqualToValue,
      }),
      reason,
      event,
    )
  }

  /** The index the keys start from: the item the event is in (real focus), else the highlight. */
  private origin(view: ListboxView, event: ListboxKeyboardEvent) {
    const target = this.isVirtualFocus() ? undefined : this.findItem(event.target)
    if (target) {
      return view.indexOf(target.element)
    }
    if (!this.isVirtualFocus()) {
      const { keysFromList } = this.getParams()
      if (keysFromList === 'within') return -1
      return keysFromList && event.target === event.currentTarget ? -1 : null
    }
    return this.highlighted && !this.isData()
      ? view.indexOf(this.highlighted)
      : Math.min(this.highlightedAt, view.count - 1)
  }

  /** A key on the list's slot. */
  onListKeyDown(event: KeyboardEvent) {
    if (!this.getParams().ownKeys?.(event)) this.onKeyDown(event)
  }

  /** The keys of the list (its root, or a virtual-focus owner): selection, moves and typeahead. */
  onKeyDown = (event: ListboxKeyboardEvent) => {
    if (composingKey(event)) return
    // Space continues a typing session even when an item's press prevented its default, as
    // upstream's typeahead reads every key.
    const continues = event.key === ' ' && this.typeahead.isTyping
    if (
      this.detached ||
      ((event.nativeEvent ?? (event as unknown as Event)).defaultPrevented && !continues)
    ) {
      return
    }
    const params = this.getParams()
    if (params.disabled) {
      return
    }
    const native = (event.nativeEvent ?? event) as unknown as KeyboardEvent
    const view = this.createView()
    const from = this.origin(view, event)
    if (from == null) {
      return
    }

    const { key } = event

    if (key === ' ' && this.typeahead.isTyping) {
      this.runTypeahead(event, view, from)
      return
    }

    if (params.select === false) {
      this.navigateOnly(event, view, from, native)
      return
    }

    const ranges = params.ranges !== false
    if (key === ' ' && event.shiftKey && params.multiple && ranges && from !== -1) {
      event.preventDefault()
      if (!params.readOnly && !view.disabled(from)) {
        if (!this.anchor) {
          this.setAnchor(view, from, toArray(params.getValue()))
        }
        this.selectRange(from, 'keyboard', native, view)
      }
      return
    }

    if (key === 'Enter' || (key === ' ' && !this.isVirtualFocus())) {
      if (from === -1) {
        return
      }
      event.preventDefault()
      this.pressIndex(view, from, native)
      return
    }

    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'a') {
      if (params.multiple && !this.isVirtualFocus()) {
        event.preventDefault()
        this.selectAll(native, view)
      }
      return
    }

    const move = getMove(key, params)
    if (move != null && event.shiftKey && !event.altKey && ranges) {
      event.preventDefault()
      event.stopPropagation()
      this.moveWithShift(view, from, move, native)
      return
    }
    const navigates = this.isData() || this.isVirtualFocus() || params.navigate
    if (move === 'pageUp' || move === 'pageDown' || (move != null && navigates)) {
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        if (this.escapes(view, from, move)) this.leave({ reason: 'keyboard', event: native })
        else this.moveFocus(view, from, move, native)
      }
      return
    }
    if (move != null) {
      return
    }

    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      this.runTypeahead(event, view, from)
    }
  }

  /** The keys of a list that only navigates: moves and typeahead, no selection. */
  private navigateOnly(
    event: ListboxKeyboardEvent,
    view: ListboxView,
    from: number,
    native: KeyboardEvent,
  ) {
    const move = getMove(event.key, this.getParams())
    if (move != null) {
      if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        event.preventDefault()
        if (this.escapes(view, from, move)) {
          this.leave()
          return
        }
        const next = this.getTarget(view, from, move)
        if (next != null) {
          this.goTo(view, next, 'keyboard', native)
        }
      }
      return
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      this.runTypeahead(event, view, from)
    }
  }

  /** Whether a move from `from` leaves the list for the owner (`allowEscape`). */
  private escapes(view: ListboxView, from: number, move: ListboxMove) {
    const params = this.getParams()
    if (!params.allowEscape || !params.loopFocus || !this.isVirtualFocus() || from === -1) {
      return false
    }
    if (move !== 'next' && move !== 'previous') {
      return false
    }
    const ahead = this.getTarget(view, from, move)
    return ahead == null || (move === 'next' ? ahead <= from : ahead >= from)
  }

  private runTypeahead(event: ListboxKeyboardEvent, view: ListboxView, from: number) {
    this.view = view
    this.elements = Array.from({ length: view.count }, (_, index) => view.element(index))
    this.labels = Array.from({ length: view.count }, (_, index) => view.label(index))
    this.focusedIndex = from
    const params = this.getParams()
    const value = params.typeaheadFromSelected ? params.getValue() : null
    let selected = -1
    if (value != null && !Array.isArray(value)) {
      for (let index = 0; index < view.count && selected === -1; index += 1) {
        if (params.isItemEqualToValue(view.value(index), value)) selected = index
      }
    }
    this.selectedIndex = selected === -1 ? null : selected
    this.typeahead.onKeyDown(event)
  }

  private selectAll(event: Event, view: ListboxView) {
    const params = this.getParams()
    if (params.readOnly) {
      return
    }
    const next = getListboxToggleAllValue({
      value: toArray(params.getValue()),
      itemValues: Array.from({ length: view.count }, (_, index) => view.value(index)),
      disabled: Array.from({ length: view.count }, (_, index) => view.disabled(index)),
      comparer: params.isItemEqualToValue,
    })
    if (params.disallowEmptySelection && next.length === 0) {
      return
    }
    this.anchor = null
    params.commit(next, 'keyboard', event)
  }

  /** The index a move from `from` lands on, `null` when it goes nowhere. */
  private getTarget(view: ListboxView, from: number, move: ListboxMove) {
    return getListboxTargetIndex({
      move,
      from,
      count: view.count,
      isDisabled: view.disabled,
      loop: this.getParams().loopFocus,
    })
  }

  /**
   * Highlights the item at `index`. A data collection first asks the app to scroll there; in real
   * focus, an item that is not mounted gets focus when it registers.
   */
  private goTo(view: ListboxView, index: number, reason: ListboxHighlightReason, event?: Event) {
    const data = this.isData()
    const element = view.element(index)
    if (this.isVirtualFocus()) {
      if (data) {
        this.getParams().onItemHighlighted?.(view.value(index), { reason, index, event })
      }
      this.setHighlight(view, index, element, { reason, event })
      return
    }
    // Set before the app is asked: its scroll may mount the item right away.
    this.pending = !element && data ? { index, restore: false } : null
    if (data) {
      this.getParams().onItemHighlighted?.(view.value(index), { reason, index, event })
    }
    this.cause = { reason, event }
    // A hovered item at the list's edge is not scrolled into view (`useListNavigation`). Through
    // `enqueueFocus`, as there: it cancels a popup's initial focus still waiting for its frame.
    if (element) enqueueFocus(element, { sync: true, preventScroll: reason === 'pointer' })
    this.cause = null
  }

  private setHighlight(
    view: ListboxView,
    index: number,
    element: HTMLElement | null,
    cause: ListboxHighlightCause = NO_CAUSE,
  ) {
    if (this.highlightedAt === index && this.highlighted === element) {
      return
    }
    this.highlighted = element
    this.highlightedAt = index
    this.reportHighlight(index === -1 ? null : view.value(index), cause)
  }

  /**
   * Highlights the item at `index` of the collection (`-1` clears it): real focus moves to it.
   * For an owner that moves the highlight itself (a Select opening on its selected item).
   */
  highlight(index: number, reason: ListboxHighlightReason = 'none', event?: Event) {
    const view = this.createView()
    if (index < 0 || index >= view.count) {
      this.leave()
      return
    }
    this.goTo(view, index, reason, event)
  }

  private reportHighlight(value: unknown, cause: ListboxHighlightCause) {
    const params = this.getParams()
    params.onHighlightChange?.(value)
    params.onHighlightCause?.(value, cause)
  }

  /** Focuses the mounted item that a pending move waits for, if it is there. */
  private flushPending() {
    const pending = this.pending
    const entry = Array.from(this.items.values()).find(
      (item) => item.element.isConnected && this.resolveIndex(item) === pending?.index,
    )
    if (!pending || !entry) {
      return
    }
    this.pending = null
    const doc = entry.element.ownerDocument
    const active = activeElement(doc)
    // Focus may have moved to the page since the move started; it is not taken back from there.
    const free =
      !active ||
      active === doc.body ||
      Array.from(this.items.values()).some((item) => contains(item.element, active))
    if (free) {
      entry.element.focus({ preventScroll: pending.restore })
    }
  }

  /** Moves the highlight without changing the selection. */
  private moveFocus(view: ListboxView, from: number, move: ListboxMove, event: Event) {
    const next = this.getTarget(view, from, move)
    if (next == null) {
      return
    }
    // A step to a mounted neighbor is the roving group's: it also runs for this key.
    const step = move === 'next' ? 1 : move === 'previous' ? -1 : 0
    if (
      step !== 0 &&
      !this.isVirtualFocus() &&
      !this.getParams().navigate &&
      view.element(next) &&
      Math.sign(next - from) === step
    ) {
      return
    }
    this.goTo(view, next, 'keyboard', event)
  }

  /** Moves the highlight with Shift held; in a multiple list it also extends the range. */
  private moveWithShift(view: ListboxView, from: number, move: ListboxMove, event: Event) {
    const params = this.getParams()
    const next = this.getTarget(view, from, move)
    if (next == null) {
      return
    }

    if (params.multiple && !params.readOnly && from !== -1) {
      this.selectRange(next, 'keyboard', event, view, from)
    }

    this.goTo(view, next, 'keyboard', event)
  }

  /** Ends the typing session and the range when focus leaves the list. */
  onBlur = (event: {
    relatedTarget: EventTarget | null
    currentTarget: EventTarget | null
    target?: EventTarget | null
  }) => {
    if (contains(event.currentTarget as Element | null, event.relatedTarget as Element | null)) {
      return
    }
    const { leaveOnBlur } = this.getParams()
    if (leaveOnBlur === false) {
      this.endTypeahead()
      return
    }
    const target = event.target as Element | null | undefined
    if (this.isData() && event.relatedTarget == null && target) {
      // A browser blurs a focused row as the virtualizer removes it, while it is still attached.
      // That is not leaving: look again once the DOM update is over. The row is restored when it
      // mounts again.
      queueMicrotask(() => {
        if (target.isConnected) {
          this.leave()
        }
      })
      return
    }
    const list = event.currentTarget as Element | null
    if (leaveOnBlur === 'microtask' && list && event.relatedTarget != null) {
      queueMicrotask(() => {
        if (!contains(list, activeElement(list.ownerDocument))) {
          this.leave()
        }
      })
      return
    }
    this.leave()
  }

  /** Ends the typing session, as focus leaving the list does. */
  endTypeahead() {
    this.typeahead.onBlur({ relatedTarget: null })
  }

  /** Clears the highlight, the typing session and the range. */
  leave(cause: ListboxHighlightCause = NO_CAUSE) {
    this.typeahead.sync()
    this.anchor = null
    this.pending = null
    if (this.highlighted || this.highlightedAt !== -1) {
      this.highlighted = null
      this.highlightedAt = -1
      this.reportHighlight(null, cause)
    }
  }

  /** An item received real focus: it is the highlighted one. */
  onItemFocus(element: HTMLElement) {
    this.pending = null
    if (this.highlighted === element) {
      return
    }
    const item = this.items.get(element)
    if (!item) {
      return
    }
    this.highlighted = element
    this.highlightedAt = this.isData() ? this.resolveIndex(item) : -1
    this.reportHighlight(item.getMeta().value, this.cause ?? NO_CAUSE)
  }

  /** The pointer moved over an item: in virtual focus it is highlighted, unless disabled. */
  onItemHover(element: HTMLElement, event?: Event) {
    if (this.highlighted === element) {
      return
    }
    const view = this.createView()
    const index = view.indexOf(element)
    if (index === -1 || view.disabled(index)) {
      return
    }
    if (this.isVirtualFocus()) {
      this.setHighlight(view, index, element, { reason: 'pointer', event })
    } else if (!this.isData()) {
      this.goTo(view, index, 'pointer', event)
    }
  }

  /**
   * Highlights the enabled item with this value, for a controlled highlight. In real focus it only
   * acts while focus is inside the list: it never takes focus from the rest of the page.
   */
  highlightValue(value: unknown) {
    const params = this.getParams()
    if (value == null) {
      return
    }
    if (!this.isVirtualFocus()) {
      const hasFocus = Array.from(this.items.values()).some((item) =>
        contains(item.element, activeElement(item.element.ownerDocument)),
      )
      if (!hasFocus) {
        return
      }
    }
    const view = this.createView()
    for (let index = 0; index < view.count; index += 1) {
      if (
        !view.disabled(index) &&
        compareItemEquality(view.value(index), value, params.isItemEqualToValue)
      ) {
        const current = this.isData() ? this.highlightedAt : -2
        if (current !== index && (this.isData() || this.highlighted !== view.element(index))) {
          this.goTo(view, index, 'none')
        }
        return
      }
    }
  }

  /** Focuses the item that holds the tab stop, else the first enabled item. */
  focusTabStop() {
    const ordered = this.getOrderedItems()
    const stop =
      ordered.find((item) => item.element.tabIndex === 0 && !item.getMeta().disabled) ??
      ordered.find((item) => !item.getMeta().disabled)
    stop?.element.focus()
  }
}

/** Makes a listbox engine. `getParams` is read on every event, so the owner's options apply. */
export function createListboxEngine(getParams: () => ListboxEngineParams) {
  return new ListboxEngine(getParams)
}

/** The move a key makes with the orientation and direction; `null` for any other key. */
function getMove(
  key: string,
  params: Pick<ListboxEngineParams, 'orientation' | 'direction'>,
): ListboxMove | null {
  if (key === 'Home') {
    return 'first'
  }
  if (key === 'End') {
    return 'last'
  }
  if (key === 'PageUp') {
    return 'pageUp'
  }
  if (key === 'PageDown') {
    return 'pageDown'
  }
  if (params.orientation === 'vertical') {
    return key === 'ArrowDown' ? 'next' : key === 'ArrowUp' ? 'previous' : null
  }
  const rtl = params.direction === 'rtl'
  if (key === 'ArrowRight') {
    return rtl ? 'previous' : 'next'
  }
  if (key === 'ArrowLeft') {
    return rtl ? 'next' : 'previous'
  }
  return null
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/** What `listboxRoot` adds to a primitive's api. */
export interface ListboxRootApi {
  /** The instance's listbox engine. */
  readonly listbox: ListboxEngine
}

/** What `listboxRoot` adds to a primitive's state: the keyed highlight and selection. */
export interface ListboxRootState {
  /** The highlighted item's value, read per item as `.is(value)`. */
  highlighted: KeyedInit<unknown>
  /** The selected value (an array when multiple), read per item as `.has(value)`. */
  selected: KeyedInit<unknown>
}

export interface ListboxRootConfig<St = any, Op = any> {
  /** The slot whose keys and blur reach the engine. Defaults to `root`. */
  readonly slot?: string | undefined
  /**
   * The repeated slot of the items. Defaults to `item`; `null` adds no item handlers (an owner
   * with several item slots registers them with the engine itself).
   */
  readonly item?: string | null | undefined
  /**
   * The engine's params from the instance's state, options and api (read when an event runs);
   * `getValue` is `value`'s, and `onHighlightChange` also writes `highlighted`.
   */
  readonly params: (state: St, options: Op, api: any) => Omit<ListboxEngineParams, 'getValue'>
  /**
   * The selected value from the instance's state and options: `selected` follows it. A list
   * without one (a Menu) only navigates, and `selected` stays `undefined`.
   */
  readonly value?: ((state: St, options: Op) => unknown) | undefined
  /** An item part's meta from its props. */
  readonly meta: (state: St, options: Op, props: any) => ListboxItemMeta
}

const retiredEngines = new WeakMap<object, { listbox: ListboxEngine; destroy(): void }>()

/**
 * The list's side of the listbox engine (rule 6): the engine in the api, the `highlighted` and
 * `selected` keyed state that the items read (`.is(value)`, `.has(value)`), so a highlight move
 * notifies only the two items whose answer changed, and the item slot's registration, press,
 * focus and hover. `selected` follows `config.value`.
 */
export function listboxRoot<St = any, Op = any>(
  config: ListboxRootConfig<St, Op>,
): Behavior<{}, ListboxRootState, ListboxRootApi> {
  const item = config.item === undefined ? 'item' : config.item
  const engineOf = (part: { api: unknown }) => (part.api as ListboxRootApi).listbox
  return {
    name: 'listboxRoot',
    state: () => ({ highlighted: keyed<unknown>(undefined), selected: keyed<unknown>(undefined) }),
    api: (context) => {
      const { instance } = context
      let kept = retiredEngines.get(instance)
      retiredEngines.delete(instance)
      if (!kept) {
        const listbox = createListboxEngine(() => {
          const state = context.state as St
          const options = context.options as Op
          const params = config.params(state, options, instance.api)
          return {
            ...params,
            getValue: () => config.value?.(state, options),
            onHighlightChange(value) {
              context.set('highlighted', value ?? undefined)
              params.onHighlightChange?.(value)
            },
          }
        })
        const value = config.value
        const stop = value
          ? instance.watch((tracker) => {
              const view = instance.view(tracker)
              context.set('selected', value(view.state as St, view.options as Op))
            })
          : () => {}
        kept = { listbox, destroy: () => (stop(), listbox.dispose()) }
      }
      const runtime = kept
      runtime.listbox.detached = false
      // An instance destroyed and kept again in the same task (StrictMode) keeps its engine, which
      // its items registered with meanwhile.
      context.own(() => {
        runtime.listbox.detached = true
        retiredEngines.set(instance, runtime)
        queueMicrotask(() => {
          if (retiredEngines.get(instance) !== runtime || !instance.destroyed) return
          retiredEngines.delete(instance)
          runtime.destroy()
        })
      })
      return { listbox: runtime.listbox }
    },
    slots: {
      [config.slot ?? 'root']: {
        on: {
          keydown: (event: KeyboardEvent, part: PartContext) => engineOf(part).onListKeyDown(event),
          focusout: (event: FocusEvent, part: PartContext) =>
            engineOf(part).onBlur({
              relatedTarget: event.relatedTarget,
              currentTarget: part.el,
              target: event.target,
            }),
        },
      },
      ...(item === null
        ? {}
        : {
            [item]: {
              on: {
                click: (event: MouseEvent, part: PartContext) =>
                  engineOf(part).pressItem(part.el as HTMLElement, event),
                focus: (_: FocusEvent, part: PartContext) =>
                  engineOf(part).onItemFocus(part.el as HTMLElement),
                mousemove: (event: MouseEvent, part: PartContext) =>
                  engineOf(part).onItemHover(part.el as HTMLElement, event),
              },
              bind: (el: Element, part: PartContext) =>
                engineOf(part).registerItem(el as HTMLElement, () =>
                  config.meta(part.state as St, part.options as Op, part.props),
                ),
            },
          }),
    },
  }
}
