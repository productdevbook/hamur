import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  DEFAULT_SORTABLE_LIST_LABELS,
  REASONS,
  SORTABLE_LIST_DRAG_THRESHOLD,
  SORTABLE_LIST_HANDLE_TEXT_WARNING,
  SORTABLE_LIST_HOLD_DISTANCE,
  SORTABLE_LIST_INTERACTIVE_SELECTOR,
  SORTABLE_LIST_ITEM_NOT_IN_VALUE_WARNING,
  SORTABLE_LIST_NO_CONTROL_WARNING,
  SORTABLE_LIST_OUT_OF_ORDER_WARNING,
  SORTABLE_LIST_STEP_STATUS_DELAY,
  compareItemEquality,
  createChangeEventDetails,
  getSortableListAllowedProjection,
  getSortableListAllowedTarget,
  getSortableListAnnouncement,
  getSortableListColumns,
  getSortableListEdgeTarget,
  getSortableListEqualItemsWarning,
  getSortableListHandleLabel,
  getSortableListIndex,
  getSortableListKeyTarget,
  getSortableListMove,
  getSortableListMoveButtonTarget,
  getSortableListMoveLabel,
  getSortableListOutsideItemWarning,
  getSortableListProjection,
  getSortableListScrollDelta,
  getSortableListTranslations,
  mergeTagListLabels,
  toNativeEvent,
  defaultItemEquality,
  getSelectFieldStringValue,
  getSortableListHandleAriaProps,
  hasSelectedValue,
  isSelectedValueDirty,
  styleToString,
} from '@hamur/ui-core'
import type {
  AnyInstance,
  ChangeAction,
  ItemEqualityComparer,
  Props,
  SortableListAnnouncementKind,
  SortableListCanMove,
  SortableListChangeEventDetails,
  SortableListChangeEventReason,
  SortableListDragActivator,
  SortableListActions,
  SortableListLabels,
  SortableListMoveTarget,
  SortableListOrientation,
  SortableListPoint,
  SortableListRect,
  TextDirection,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type { Context, FieldState, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { autoScrollOnDrag } from './drag-auto-scroll'
import { HELD } from './primitive/bind'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'
import { FormReset } from './form-reset'
import { LiveStatus } from './live-status'
import { eventAt } from './event-at'
import { isTouchLikePointerType } from './press-and-hold'
import { Frame, Timeout } from './popups/timeout'

export interface SortableListControllerParams {
  value: readonly unknown[]
  defaultValue: readonly unknown[]
  comparer: ItemEqualityComparer
  itemToStringLabel: (item: any) => string
  canMove: SortableListCanMove | undefined
  orientation: SortableListOrientation
  direction: TextDirection
  dragActivator: SortableListDragActivator
  longPressDelay: number
  disabled: boolean
  readOnly: boolean
  labels: Partial<SortableListLabels> | undefined
  form: string | undefined
  /** `false` leaves the development warnings to the component that composes the controller. */
  checks?: boolean | undefined
  setValue(value: unknown[], details: SortableListChangeEventDetails): void
}

export interface SortableListSnapshot {
  version: number
  /** A keyboard grab, or a pointer drag past its threshold, is in progress. */
  sorting: boolean
  /** The item being moved, while `sorting`. */
  movingValue: unknown
  /** The session is a grab (by a key or a click), not a pointer drag. */
  grabbed: boolean
}

interface ItemEntry {
  value: unknown
  getDisabled: () => boolean
}

interface HandleEntry {
  value: unknown
  getNamed: () => boolean
}

interface MoveButtonEntry {
  value: unknown
  to: SortableListMoveTarget
}

interface Session {
  kind: 'keyboard' | 'pointer'
  item: unknown
  from: number
  to: number
  value: readonly unknown[]
  slots: SortableListRect[]
  elements: (HTMLElement | null)[]
  columns: number
  scroller: HTMLElement | null
  scrollTop: number
  scrollLeft: number
  listeners: AbortController
}

interface Gesture {
  pointerId: number
  item: unknown
  from: number
  capture: HTMLElement
  itemElement: HTMLElement
  needsHold: boolean
  held: boolean
  started: boolean
  canceled: boolean
  startX: number
  startY: number
  lastX: number
  lastY: number
  listeners: AbortController
}

interface PendingFocus {
  item: unknown
  index: number
  to: SortableListMoveTarget | null
  /** A focused element that is neither a Handle nor a MoveButton. */
  element?: HTMLElement | undefined
}

const PART_OWNERS = new WeakMap<Element, SortableListController>()

let activeGesture: Gesture | null = null

function sameArray(a: readonly unknown[], b: readonly unknown[], comparer: ItemEqualityComparer) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((item, index) => compareItemEquality(item, b[index], comparer)))
  )
}

function toRect(element: HTMLElement | null): SortableListRect {
  if (!element) {
    return { left: 0, top: 0, width: 0, height: 0 }
  }
  const rect = element.getBoundingClientRect()
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

function parentOf(node: Node): Node | null {
  return node.parentNode ?? ((node as unknown as ShadowRoot).host || null)
}

/** The nearest scrolling ancestor of `element`, itself included, else the page. */
function findScroller(element: HTMLElement, horizontal: boolean): HTMLElement | null {
  const doc = ownerDocument(element)
  const win = ownerWindow(element)
  let node: HTMLElement | null = element
  while (node && node !== doc.body && node !== doc.documentElement) {
    const style = win.getComputedStyle(node)
    const overflow = horizontal ? style.overflowX : style.overflowY
    const scrollable = horizontal
      ? node.scrollWidth > node.clientWidth
      : node.scrollHeight > node.clientHeight
    if (/(auto|scroll)/.test(overflow) && scrollable) {
      return node
    }
    node = node.parentElement
  }
  return (doc.scrollingElement as HTMLElement | null) ?? null
}

function setTranslation(element: HTMLElement, point: SortableListPoint) {
  element.style.setProperty('--sortable-item-translate-x', `${point.x}px`)
  element.style.setProperty('--sortable-item-translate-y', `${point.y}px`)
}

function clearTranslation(element: HTMLElement) {
  element.style.removeProperty('--sortable-item-translate-x')
  element.style.removeProperty('--sortable-item-translate-y')
}

/**
 * Owns a Sortable List's behaviour: the keyboard grab and the direct moves of the Handles, the
 * MoveButtons, click to place, the pointer drag with its preview and auto-scroll, the
 * announcements, focus after a move, the form reset and the development warnings. An adapter
 * renders the parts, spreads the prop getters and calls `afterRender` after every render.
 */
export class SortableListController {
  private readonly listeners = new Set<() => void>()
  private readonly status = new LiveStatus()
  private readonly items = new Map<HTMLElement, ItemEntry>()
  private readonly handles = new Map<HTMLElement, HandleEntry>()
  private readonly moveButtons = new Map<HTMLElement, MoveButtonEntry>()
  private readonly previewElements = new Set<HTMLElement>()
  private readonly warned = new Set<string>()
  private readonly stepTimeout = new Timeout()
  private readonly holdTimeout = new Timeout()
  private readonly formReset = new FormReset((event) => this.handleReset(event))
  private readonly checkTimeout = new Timeout()
  private readonly scrollFrame = new Frame()
  private readonly clearFrame = new Frame()
  private readonly focusFrame = new Frame()
  private root: HTMLElement | null = null
  private list: HTMLElement | null = null
  private mounted = false
  private formId: string | undefined
  private session: Session | null = null
  private gesture: Gesture | null = null
  private pendingFocus: PendingFocus | null = null
  private heldRollBack: (() => void) | null = null
  private suppressClick = false
  private handledClick: Event | null = null
  private renderedValue: readonly unknown[] | null = null
  private snapshot: SortableListSnapshot = {
    version: 0,
    sorting: false,
    movingValue: undefined,
    grabbed: false,
  }

  constructor(private readonly getParams: () => SortableListControllerParams) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): SortableListSnapshot => this.snapshot

  private notify() {
    const session = this.session
    const next: SortableListSnapshot = {
      version: this.snapshot.version + 1,
      sorting: session !== null,
      movingValue: session?.item,
      grabbed: session?.kind === 'keyboard',
    }
    if (
      next.sorting === this.snapshot.sorting &&
      next.grabbed === this.snapshot.grabbed &&
      Object.is(next.movingValue, this.snapshot.movingValue)
    ) {
      return
    }
    this.snapshot = next
    this.listeners.forEach((listener) => listener())
  }

  // -------------------------------------------------------------------------------------------
  // Lifecycle

  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    this.attachForm()
    this.scheduleCheck()
  }

  dispose() {
    this.mounted = false
    this.heldRollBack = null
    this.formReset.dispose()
    this.endGesture()
    if (this.session) {
      this.session.listeners.abort()
      this.session = null
    }
    this.clearPreview()
    this.stepTimeout.clear()
    this.holdTimeout.clear()
    this.checkTimeout.clear()
    this.scrollFrame.cancel()
    this.clearFrame.cancel()
    this.focusFrame.cancel()
    this.pendingFocus = null
    this.status.clear()
  }

  /** Called by the adapter after every render, with the value it rendered. */
  afterRender(value: readonly unknown[]) {
    const params = this.getParams()
    if (this.mounted && params.form !== this.formId) {
      this.attachForm()
    }
    if ((this.session || this.gesture) && (params.disabled || params.readOnly)) {
      this.cancel()
    }
    const previous = this.renderedValue
    this.renderedValue = value
    const changed = previous !== null && !sameArray(previous, value, params.comparer)
    if (changed) {
      if (this.session && !sameArray(this.session.value, value, params.comparer)) {
        this.cancel()
      } else if (this.gesture && !this.session) {
        this.endGesture()
      }
      if (!this.session) {
        this.clearFrame.cancel()
        this.clearPreview()
      }
      if (this.pendingFocus && !this.flushFocus(false)) {
        queueMicrotask(() => this.flushFocus(false))
      }
    }
    if (this.mounted) {
      this.scheduleCheck()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Registration

  setStatusElement(element: HTMLElement | null) {
    if (!element) {
      this.status.clear()
    }
    this.status.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  registerList(element: HTMLElement) {
    this.list = element
    return () => {
      if (this.list === element) {
        this.list = null
      }
    }
  }

  registerItem(element: HTMLElement, value: unknown, getDisabled: () => boolean) {
    const entry: ItemEntry = { value, getDisabled }
    this.items.set(element, entry)
    PART_OWNERS.set(element, this)
    return () => {
      if (this.items.get(element) === entry) {
        this.items.delete(element)
        PART_OWNERS.delete(element)
      }
      const moving = this.session?.item ?? this.gesture?.item
      if (moving !== undefined && this.matches(moving, value)) {
        queueMicrotask(() => {
          const current = this.session?.item ?? this.gesture?.item
          if (current !== undefined && this.matches(current, value) && !this.findItem(value)) {
            this.cancel()
          }
        })
      }
    }
  }

  registerHandle(element: HTMLElement, value: unknown, getNamed: () => boolean) {
    const entry: HandleEntry = { value, getNamed }
    this.handles.set(element, entry)
    PART_OWNERS.set(element, this)
    return () => {
      if (this.handles.get(element) === entry) {
        this.handles.delete(element)
        PART_OWNERS.delete(element)
      }
    }
  }

  registerMoveButton(element: HTMLElement, value: unknown, to: SortableListMoveTarget) {
    const entry: MoveButtonEntry = { value, to }
    this.moveButtons.set(element, entry)
    PART_OWNERS.set(element, this)
    return () => {
      if (this.moveButtons.get(element) === entry) {
        this.moveButtons.delete(element)
        PART_OWNERS.delete(element)
      }
    }
  }

  warnPartOutsideItem(part: 'Handle' | 'MoveButton') {
    this.warnOnce(`outside:${part}`, getSortableListOutsideItemWarning(part))
  }

  // -------------------------------------------------------------------------------------------
  // What the adapter renders

  getLabels(): SortableListLabels {
    return mergeTagListLabels(DEFAULT_SORTABLE_LIST_LABELS, this.getParams().labels)
  }

  getIndex(item: unknown) {
    const params = this.getParams()
    return getSortableListIndex(params.value, item, params.comparer)
  }

  getHandleLabel(item: unknown): string | undefined {
    const params = this.getParams()
    const labels = this.getLabels()
    if (!labels.handle) {
      return undefined
    }
    return getSortableListHandleLabel(labels, {
      name: params.itemToStringLabel(item),
      position: this.getIndex(item) + 1,
      count: params.value.length,
    })
  }

  getMoveButtonLabel(item: unknown, to: SortableListMoveTarget): string | undefined {
    const params = this.getParams()
    const labels = this.getLabels()
    const label = getSortableListMoveLabel(
      to,
      params.orientation,
      params.direction,
      labels,
      params.itemToStringLabel(item),
    )
    return label || undefined
  }

  /** Whether a MoveButton's move applies, ignoring read-only (`data-disabled` follows this). */
  canMoveButton(item: unknown, to: SortableListMoveTarget, itemDisabled: boolean) {
    const params = this.getParams()
    if (itemDisabled || params.disabled) {
      return false
    }
    return this.getMoveButtonTarget(item, to) !== null
  }

  getInstructions() {
    return this.getLabels().instructions
  }

  private getMoveButtonTarget(item: unknown, to: SortableListMoveTarget) {
    const params = this.getParams()
    return getSortableListMoveButtonTarget({
      value: params.value,
      item,
      from: this.getIndex(item),
      to,
      canMove: params.canMove,
    })
  }

  getListProps(): Props {
    return {
      onMouseDown: (raw: any) => {
        if (this.session?.kind !== 'keyboard') {
          return
        }
        const event = toNativeEvent(raw) as MouseEvent
        const found = this.findItemTarget(getTarget(event))
        if (found && !found.interactive) {
          raw.preventDefault()
        }
      },
      onClick: (raw: any) => {
        const event = toNativeEvent(raw)
        if (this.handledClick === event) {
          return
        }
        const session = this.session
        if (session?.kind !== 'keyboard') {
          return
        }
        const found = this.findItemTarget(getTarget(event))
        if (!found || found.interactive) {
          return
        }
        this.placeAt(found.value, event)
      },
    }
  }

  getItemProps(item: unknown, options: { disabled: boolean }): Props {
    return {
      onPointerDown: (raw: any) => {
        const event = toNativeEvent(raw) as PointerEvent
        const element = raw.currentTarget as HTMLElement
        if (
          options.disabled ||
          this.getParams().dragActivator !== 'item' ||
          !element ||
          this.items.get(element) === undefined
        ) {
          return
        }
        const found = this.findItemTarget(getTarget(event))
        if (!found || found.element !== element || found.interactive || found.control) {
          return
        }
        this.startGesture(event, item, element, element, true)
      },
    }
  }

  getHandleProps(item: unknown, options: { disabled: boolean }): Props {
    return {
      onKeyDown: (raw: any) => {
        if (!options.disabled) {
          this.handleKeyDown(raw, item)
        }
      },
      onKeyUp: (raw: any) => {
        const event = toNativeEvent(raw) as KeyboardEvent
        if (event.key === ' ' && !options.disabled) {
          raw.preventDefault()
        }
      },
      onClick: (raw: any) => {
        const event = toNativeEvent(raw)
        this.handledClick = event
        if (this.suppressClick) {
          this.suppressClick = false
          return
        }
        if (!options.disabled) {
          this.handleClick(item, event)
        }
      },
      onBlur: () => {
        const session = this.session
        if (session?.kind === 'keyboard' && this.matches(session.item, item)) {
          this.cancel()
        }
      },
      onPointerDown: (raw: any) => {
        if (options.disabled) {
          return
        }
        const event = toNativeEvent(raw) as PointerEvent
        const capture = raw.currentTarget as HTMLElement
        const itemElement = this.findItem(item)
        if (capture && itemElement) {
          this.startGesture(event, item, capture, itemElement, false)
        }
      },
    }
  }

  getMoveButtonProps(item: unknown, to: SortableListMoveTarget): Props {
    return {
      onClick: (raw: any) => {
        const params = this.getParams()
        if (params.disabled || params.readOnly) {
          return
        }
        const target = this.getMoveButtonTarget(item, to)
        if (target === null) {
          return
        }
        this.commit(item, target, REASONS.triggerPress, toNativeEvent(raw), {
          announce: 'moved',
          focus: to,
        })
      },
    }
  }

  // -------------------------------------------------------------------------------------------
  // Imperative actions

  /** Commits a move as a MoveButton would; `false` when it does not apply or was canceled. */
  move(item: unknown, to: number, itemDisabled = this.isItemDisabled(item)): boolean {
    const params = this.getParams()
    const from = this.getIndex(item)
    if (
      params.disabled ||
      params.readOnly ||
      itemDisabled ||
      from === -1 ||
      to === from ||
      to < 0 ||
      to >= params.value.length
    ) {
      return false
    }
    if (
      params.canMove &&
      !params.canMove({ item: params.value[from], from, to, value: params.value })
    ) {
      return false
    }
    return this.commit(item, to, REASONS.imperativeAction, undefined, { announce: 'moved' })
  }

  /** Cancels a grab or a drag, announcing it when the item is still in the value. */
  cancel() {
    const session = this.session
    const gesture = this.gesture
    if (!session) {
      this.endGesture()
      return
    }
    const announce = !(gesture?.canceled ?? false)
    this.endGesture()
    this.endSession()
    this.clearFrame.cancel()
    this.clearPreview()
    if (announce) {
      this.announceAt('canceled', session.item, this.getParams().value)
    }
  }

  focusFirstHandle() {
    const params = this.getParams()
    for (const entry of params.value) {
      const element = this.findHandle(entry)
      if (element && element.getAttribute('aria-disabled') !== 'true') {
        element.focus()
        return
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keys and clicks

  private handleKeyDown(raw: any, item: unknown) {
    const event = toNativeEvent(raw) as KeyboardEvent
    const params = this.getParams()
    if (params.disabled || params.readOnly) {
      return
    }
    const { key } = event
    const modified = event.ctrlKey || event.metaKey || event.shiftKey
    const session = this.session
    if (!session) {
      if (this.gesture) {
        return
      }
      if ((key === 'Enter' || key === ' ') && !event.altKey && !modified) {
        raw.preventDefault()
        this.grab(item)
        return
      }
      if ((key === 'ArrowUp' || key === 'ArrowDown') && event.altKey && !modified) {
        raw.preventDefault()
        this.directMove(item, key === 'ArrowDown' ? 1 : -1, event)
      }
      return
    }
    if (session.kind !== 'keyboard' || !this.matches(session.item, item)) {
      return
    }
    if (key === 'Escape') {
      raw.preventDefault()
      raw.stopPropagation()
      this.cancel()
      return
    }
    if (event.altKey || modified) {
      return
    }
    if (key === 'Enter' || key === ' ') {
      raw.preventDefault()
      this.drop(REASONS.keyboard, event)
      return
    }
    const target = getSortableListKeyTarget({
      key,
      orientation: params.orientation,
      direction: params.direction,
      columns: session.columns,
    })
    if (target === null) {
      return
    }
    raw.preventDefault()
    const to =
      target === 'start' || target === 'end'
        ? getSortableListEdgeTarget({
            value: session.value,
            item: session.item,
            from: session.from,
            edge: target,
            canMove: params.canMove,
          })
        : getSortableListAllowedTarget({
            value: session.value,
            item: session.item,
            from: session.from,
            at: session.to,
            step: target,
            canMove: params.canMove,
          })
    if (to === null || to === session.to) {
      return
    }
    this.step(to)
  }

  private handleClick(item: unknown, event: Event) {
    const params = this.getParams()
    if (params.disabled || params.readOnly || this.gesture) {
      return
    }
    const session = this.session
    if (!session) {
      this.grab(item)
      return
    }
    if (session.kind !== 'keyboard') {
      return
    }
    if (this.matches(session.item, item)) {
      this.drop(REASONS.pointer, event)
      return
    }
    this.placeAt(item, event)
  }

  private placeAt(item: unknown, event: Event) {
    const session = this.session
    if (!session) {
      return
    }
    const params = this.getParams()
    const to = getSortableListIndex(session.value, item, params.comparer)
    if (to === -1 || to === session.from) {
      return
    }
    if (
      params.canMove &&
      !params.canMove({ item: session.item, from: session.from, to, value: session.value })
    ) {
      return
    }
    session.to = to
    this.drop(REASONS.pointer, event)
  }

  private handleDocumentClick = (event: MouseEvent) => {
    if (this.session?.kind !== 'keyboard') {
      return
    }
    const target = getTarget(event) as Element | null
    if (target && this.list && contains(this.list, target)) {
      return
    }
    this.cancel()
  }

  /** The nearest Item of this Root around `target`, and whether a control sits in between. */
  private findItemTarget(target: EventTarget | null) {
    let node = target as Node | null
    let interactive = false
    let control = false
    while (node && node !== this.list) {
      if (node.nodeType === 1) {
        const element = node as HTMLElement
        const owner = PART_OWNERS.get(element)
        const entry = owner === this ? this.items.get(element) : undefined
        if (entry) {
          return { element, value: entry.value, interactive, control }
        }
        if (owner !== undefined && owner !== this) {
          return null
        }
        if (owner === this && this.handles.has(element)) {
          control = true
        } else if (owner === this && this.moveButtons.has(element)) {
          interactive = true
        } else if (element.matches(SORTABLE_LIST_INTERACTIVE_SELECTOR)) {
          interactive = true
        }
      }
      node = parentOf(node)
    }
    return null
  }

  // -------------------------------------------------------------------------------------------
  // Grab, steps and drops

  private grab(item: unknown) {
    const params = this.getParams()
    const from = this.getIndex(item)
    if (from === -1 || this.isItemDisabled(item)) {
      return
    }
    const session = this.createSession('keyboard', item, from)
    const doc = ownerDocument(this.list ?? this.root)
    doc.addEventListener('click', this.handleDocumentClick, { signal: session.listeners.signal })
    this.session = session
    this.clearFrame.cancel()
    this.writePreview()
    this.announceAt('pickedUp', item, params.value)
    this.notify()
  }

  private createSession(kind: Session['kind'], item: unknown, from: number): Session {
    const params = this.getParams()
    const elements = params.value.map((entry) => this.findItem(entry))
    const slots = elements.map(toRect)
    const horizontal = params.orientation === 'horizontal'
    const scroller = this.list ? findScroller(this.list, horizontal) : null
    return {
      kind,
      item,
      from,
      to: from,
      value: params.value,
      slots,
      elements,
      columns: getSortableListColumns(slots),
      scroller,
      scrollTop: scroller?.scrollTop ?? 0,
      scrollLeft: scroller?.scrollLeft ?? 0,
      listeners: new AbortController(),
    }
  }

  private step(to: number) {
    const session = this.session
    if (!session) {
      return
    }
    session.to = to
    this.writePreview()
    this.keepInView(session)
    const params = this.getParams()
    const text = getSortableListAnnouncement('step', this.getLabels(), {
      name: params.itemToStringLabel(session.item),
      position: to + 1,
      count: session.value.length,
    })
    this.stepTimeout.start(SORTABLE_LIST_STEP_STATUS_DELAY, () => {
      if (this.mounted) {
        this.status.announce(text)
      }
    })
  }

  /**
   * Whether the drop of an ended session moves its item. A failed `valueChangeAction` rolls the
   * order back as the session ends, so the drop is checked against the order it is applied to.
   */
  private dropMoves(session: Session) {
    if (session.to === session.from) {
      return false
    }
    const { value, canMove, comparer } = this.getParams()
    if (sameArray(session.value, value, comparer)) {
      return true
    }
    const from = this.getIndex(session.item)
    return (
      from !== -1 &&
      from !== session.to &&
      (!canMove || canMove({ item: value[from], from, to: session.to, value }))
    )
  }

  private drop(reason: SortableListChangeEventReason, event: Event) {
    const session = this.session
    if (!session) {
      return
    }
    this.endSession()
    if (!this.dropMoves(session)) {
      this.clearPreview()
      this.announceAt('dropped', session.item, this.getParams().value)
      return
    }
    this.commit(session.item, session.to, reason, event, { announce: 'dropped', focus: 'handle' })
  }

  private directMove(item: unknown, step: number, event: Event) {
    const params = this.getParams()
    const from = this.getIndex(item)
    if (from === -1 || this.isItemDisabled(item)) {
      return
    }
    const to = getSortableListAllowedTarget({
      value: params.value,
      item: params.value[from],
      from,
      step,
      canMove: params.canMove,
    })
    if (to === null) {
      return
    }
    const view = this.createSession('keyboard', item, from)
    view.to = to
    if (this.commit(item, to, REASONS.keyboard, event, { announce: 'moved', focus: 'handle' })) {
      this.keepInView(view)
    }
  }

  /** The one commit path of every move. */
  private commit(
    item: unknown,
    to: number,
    reason: SortableListChangeEventReason,
    event: Event | undefined,
    options: { announce: SortableListAnnouncementKind; focus?: 'handle' | SortableListMoveTarget },
  ): boolean {
    const params = this.getParams()
    const from = this.getIndex(item)
    const next = getSortableListMove({ value: params.value, item, to, comparer: params.comparer })
    if (!next) {
      this.clearPreview()
      return false
    }
    const moved = params.value[from]
    // Read before the write: a name can follow the item's place.
    const name = params.itemToStringLabel(moved)
    const details = createChangeEventDetails(reason, event, undefined, {
      item: moved,
      from,
      to,
    }) as SortableListChangeEventDetails
    params.setValue(next, details)
    if (details.isCanceled) {
      this.clearFrame.cancel()
      this.clearPreview()
      return false
    }
    if (this.previewElements.size > 0) {
      this.clearFrame.request(() => this.clearPreview())
    }
    if (options.focus) {
      this.pendingFocus = {
        item: moved,
        index: to,
        to: options.focus === 'handle' ? null : options.focus,
      }
      this.focusFrame.request(() => this.flushFocus(true))
    }
    this.announceAt(options.announce, moved, next, name)
    return true
  }

  private endSession() {
    const session = this.session
    if (!session) {
      return
    }
    session.listeners.abort()
    this.stepTimeout.clear()
    this.session = null
    this.notify()
    this.releaseRollBack()
  }

  // -------------------------------------------------------------------------------------------
  // The rollback of a failed `valueChangeAction`

  /**
   * Keeps the rollback of a failed run (`ChangeInit.hold`) while a grab or a drag is in progress:
   * an order that changes under it would cancel it. It runs when the move ends, before its commit.
   */
  holdRollBack = (rollBack: () => void): boolean => {
    if (this.session || this.gesture) {
      this.heldRollBack = rollBack
      return true
    }
    this.keepFocus()
    return false
  }

  private releaseRollBack() {
    const rollBack = this.heldRollBack
    if (!rollBack || this.session || this.gesture) {
      return
    }
    this.heldRollBack = null
    this.keepFocus()
    rollBack()
  }

  /** Focuses the focused part of the list again after the order it is about to show. */
  private keepFocus() {
    const root = this.root
    const element = root && (activeElement(ownerDocument(root)) as HTMLElement | null)
    if (!element || !contains(root, element)) {
      return
    }
    const button = this.moveButtons.get(element)
    const entry = button ?? this.handles.get(element)
    this.pendingFocus = {
      item: entry?.value,
      index: entry ? this.getIndex(entry.value) : 0,
      to: button?.to ?? null,
      element: entry ? undefined : element,
    }
    this.focusFrame.request(() => this.flushFocus(true))
  }

  // -------------------------------------------------------------------------------------------
  // Pointer drag

  private startGesture(
    event: PointerEvent,
    item: unknown,
    capture: HTMLElement,
    itemElement: HTMLElement,
    fromBody: boolean,
  ) {
    this.suppressClick = false
    const params = this.getParams()
    if (
      activeGesture ||
      this.session ||
      event.button !== 0 ||
      event.isPrimary === false ||
      params.disabled ||
      params.readOnly ||
      this.isItemDisabled(item)
    ) {
      return
    }
    const from = this.getIndex(item)
    if (from === -1) {
      return
    }
    const touch = isTouchLikePointerType(event.pointerType)
    const gesture: Gesture = {
      pointerId: event.pointerId,
      item,
      from,
      capture,
      itemElement,
      needsHold: touch && fromBody,
      held: false,
      started: false,
      canceled: false,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      listeners: new AbortController(),
    }
    this.gesture = gesture
    activeGesture = gesture
    const doc = ownerDocument(capture)
    const { signal } = gesture.listeners
    doc.addEventListener('pointermove', this.handlePointerMove, { signal })
    doc.addEventListener('pointerup', this.handlePointerUp, { signal })
    doc.addEventListener('pointercancel', this.handlePointerCancel, { signal })
    capture.addEventListener('lostpointercapture', this.handleLostPointerCapture, { signal })
    doc.addEventListener('keydown', this.handleGestureKeyDown, { signal, capture: true })
    doc.addEventListener('selectstart', this.handleSelectStart, { signal })
    if (touch) {
      doc.addEventListener('touchmove', this.handleTouchMove, { signal, passive: false })
    }
    try {
      capture.setPointerCapture(event.pointerId)
    } catch {
      // A synthetic pointer has no active pointer to capture.
    }
    if (gesture.needsHold) {
      this.holdTimeout.start(params.longPressDelay, () => {
        if (this.gesture === gesture) {
          gesture.held = true
        }
      })
    }
  }

  private handlePointerMove = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || event.pointerId !== gesture.pointerId || gesture.canceled) {
      return
    }
    gesture.lastX = event.clientX
    gesture.lastY = event.clientY
    const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY)
    if (gesture.needsHold && !gesture.held) {
      if (distance > SORTABLE_LIST_HOLD_DISTANCE) {
        this.endGesture()
      }
      return
    }
    if (!gesture.started) {
      if (distance < SORTABLE_LIST_DRAG_THRESHOLD) {
        return
      }
      gesture.started = true
      this.session = this.createSession('pointer', gesture.item, gesture.from)
      this.clearFrame.cancel()
      this.notify()
      this.scrollFrame.request(this.autoScroll)
    }
    this.updateDrag()
  }

  private updateDrag() {
    const gesture = this.gesture
    const session = this.session
    if (!gesture?.started || gesture.canceled || session?.kind !== 'pointer') {
      return
    }
    const params = this.getParams()
    const scrollX = (session.scroller?.scrollLeft ?? 0) - session.scrollLeft
    const scrollY = (session.scroller?.scrollTop ?? 0) - session.scrollTop
    const dx = gesture.lastX - gesture.startX + scrollX
    const dy = gesture.lastY - gesture.startY + scrollY
    const delta: SortableListPoint =
      params.orientation === 'vertical'
        ? { x: 0, y: dy }
        : params.orientation === 'horizontal'
          ? { x: dx, y: 0 }
          : { x: dx, y: dy }
    const projected = getSortableListProjection({
      slots: session.slots,
      from: session.from,
      delta,
      orientation: params.orientation,
      direction: params.direction,
    })
    session.to = getSortableListAllowedProjection({
      value: session.value,
      item: session.item,
      from: session.from,
      to: projected,
      canMove: params.canMove,
    })
    this.writePreview(delta)
  }

  private autoScroll = () => {
    const gesture = this.gesture
    const session = this.session
    if (!gesture?.started || gesture.canceled || !session) {
      return
    }
    const params = this.getParams()
    const top = session.scroller?.scrollTop
    const left = session.scroller?.scrollLeft
    const point = { clientX: gesture.lastX, clientY: gesture.lastY }
    const options = { document: true }
    if (params.orientation !== 'horizontal') {
      autoScrollOnDrag(gesture.itemElement, point, 'block', options)
    }
    if (params.orientation !== 'vertical') {
      autoScrollOnDrag(gesture.itemElement, point, 'inline', options)
    }
    if (session.scroller?.scrollTop !== top || session.scroller?.scrollLeft !== left) {
      this.updateDrag()
    }
    this.scrollFrame.request(this.autoScroll)
  }

  private handlePointerUp = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || event.pointerId !== gesture.pointerId) {
      return
    }
    if (!gesture.started) {
      this.endGesture()
      return
    }
    this.suppressClick = true
    const session = this.session
    this.endGesture()
    if (gesture.canceled || !session) {
      this.endSession()
      return
    }
    this.endSession()
    if (!this.dropMoves(session)) {
      this.clearPreview()
      if (session.to !== session.from) {
        this.announceAt('dropped', session.item, this.getParams().value)
      }
      return
    }
    this.commit(session.item, session.to, REASONS.drag, event, { announce: 'dropped' })
  }

  private handlePointerCancel = (event: PointerEvent) => {
    if (this.gesture && event.pointerId === this.gesture.pointerId) {
      if (this.gesture.started) {
        this.suppressClick = true
      }
      this.cancel()
    }
  }

  private handleLostPointerCapture = (event: PointerEvent) => {
    const gesture = this.gesture
    if (gesture && event.pointerId === gesture.pointerId && gesture.started) {
      this.suppressClick = true
      this.cancel()
    }
  }

  /**
   * Escape during a drag restores at once: the preview, the state attributes and the status
   * are written to the DOM now, and the adapter's state follows at the release.
   */
  private handleGestureKeyDown = (event: KeyboardEvent) => {
    const gesture = this.gesture
    const session = this.session
    if (event.key !== 'Escape' || !gesture?.started || gesture.canceled || !session) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    gesture.canceled = true
    this.scrollFrame.cancel()
    this.clearPreview()
    this.root?.removeAttribute('data-sorting')
    this.list?.removeAttribute('data-sorting')
    this.items.forEach((entry, element) => {
      if (this.matches(entry.value, session.item)) {
        element.removeAttribute('data-dragging')
      }
    })
    this.handles.forEach((entry, element) => {
      if (this.matches(entry.value, session.item)) {
        element.removeAttribute('data-dragging')
      }
    })
    this.announceAt('canceled', session.item, this.getParams().value)
  }

  private handleSelectStart = (event: Event) => {
    if (this.gesture?.started) {
      event.preventDefault()
    }
  }

  private handleTouchMove = (event: TouchEvent) => {
    const gesture = this.gesture
    if (gesture && (gesture.held || gesture.started) && event.cancelable) {
      event.preventDefault()
    }
  }

  private endGesture() {
    const gesture = this.gesture
    if (!gesture) {
      return
    }
    gesture.listeners.abort()
    this.holdTimeout.clear()
    this.scrollFrame.cancel()
    try {
      if (gesture.capture.hasPointerCapture?.(gesture.pointerId)) {
        gesture.capture.releasePointerCapture(gesture.pointerId)
      }
    } catch {
      // Released already.
    }
    this.gesture = null
    if (activeGesture === gesture) {
      activeGesture = null
    }
    this.releaseRollBack()
  }

  // -------------------------------------------------------------------------------------------
  // Preview

  private writePreview(pointer?: SortableListPoint) {
    const session = this.session
    if (!session) {
      return
    }
    const params = this.getParams()
    const translations = getSortableListTranslations({
      slots: session.slots,
      from: session.from,
      to: session.to,
      orientation: params.orientation,
      direction: params.direction,
    })
    if (pointer) {
      translations[session.from] = pointer
    }
    session.elements.forEach((element, index) => {
      if (!element) {
        return
      }
      const point = translations[index]
      if (index === session.from || point.x !== 0 || point.y !== 0) {
        setTranslation(element, point)
        this.previewElements.add(element)
      } else if (this.previewElements.has(element)) {
        clearTranslation(element)
        this.previewElements.delete(element)
      }
    })
  }

  private clearPreview() {
    this.previewElements.forEach(clearTranslation)
    this.previewElements.clear()
  }

  /** Scrolls the List's scroll container, else the page, so the moving item's box is inside. */
  private keepInView(session: Session) {
    const scroller = session.scroller
    const slot = session.slots[session.from]
    if (!scroller || !slot || (slot.width === 0 && slot.height === 0)) {
      return
    }
    const params = this.getParams()
    const translation = getSortableListTranslations({
      slots: session.slots,
      from: session.from,
      to: session.to,
      orientation: params.orientation,
      direction: params.direction,
    })[session.from]
    const box = {
      left: slot.left + translation.x - (scroller.scrollLeft - session.scrollLeft),
      top: slot.top + translation.y - (scroller.scrollTop - session.scrollTop),
      width: slot.width,
      height: slot.height,
    }
    const doc = ownerDocument(scroller)
    const win = ownerWindow(scroller)
    const container =
      scroller === doc.scrollingElement
        ? { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight }
        : toRect(scroller)
    const delta = getSortableListScrollDelta(box, container)
    if (delta.x !== 0) {
      scroller.scrollLeft += delta.x
    }
    if (delta.y !== 0) {
      scroller.scrollTop += delta.y
    }
  }

  // -------------------------------------------------------------------------------------------
  // Focus after a move

  /**
   * Focuses the control that made the move on the moved item. `final` is the last try, a frame
   * after the commit: when the item is gone, focus that was lost goes to the Handle at its index.
   */
  private flushFocus(final: boolean): boolean {
    const pending = this.pendingFocus
    if (!pending) {
      return true
    }
    const element =
      pending.element ??
      (pending.to === null
        ? this.findHandle(pending.item)
        : this.findMoveButton(pending.item, pending.to))
    if (element) {
      this.pendingFocus = null
      this.focusFrame.cancel()
      if (activeElement(ownerDocument(element)) !== element) {
        element.focus()
      }
      return true
    }
    if (!final) {
      return false
    }
    this.pendingFocus = null
    const params = this.getParams()
    const doc = ownerDocument(this.list ?? this.root)
    const active = activeElement(doc)
    if (active && active !== doc.body) {
      return true
    }
    const index = Math.min(pending.index, params.value.length - 1)
    const fallback = index >= 0 ? this.findHandle(params.value[index]) : null
    fallback?.focus()
    return true
  }

  // -------------------------------------------------------------------------------------------
  // Status

  /** Writes `text` into the status region, in place of a step that waits. */
  announce(text: string) {
    this.stepTimeout.clear()
    this.status.announce(text)
  }

  private announceAt(
    kind: SortableListAnnouncementKind,
    item: unknown,
    value: readonly unknown[],
    name?: string,
  ) {
    this.stepTimeout.clear()
    const params = this.getParams()
    const index = getSortableListIndex(value, item, params.comparer)
    if (index === -1) {
      return
    }
    this.status.announce(
      getSortableListAnnouncement(kind, this.getLabels(), {
        name: name ?? params.itemToStringLabel(item),
        position: index + 1,
        count: value.length,
      }),
    )
  }

  // -------------------------------------------------------------------------------------------
  // Lookups

  private matches(a: unknown, b: unknown) {
    return compareItemEquality(a, b, this.getParams().comparer)
  }

  private isItemDisabled(item: unknown) {
    for (const [element, entry] of this.items) {
      if (element.isConnected && this.matches(entry.value, item)) {
        return entry.getDisabled()
      }
    }
    return false
  }

  private findItem(item: unknown): HTMLElement | null {
    for (const [element, entry] of this.items) {
      if (element.isConnected && this.matches(entry.value, item)) {
        return element
      }
    }
    return null
  }

  private findHandle(item: unknown): HTMLElement | null {
    for (const [element, entry] of this.handles) {
      if (element.isConnected && this.matches(entry.value, item)) {
        return element
      }
    }
    return null
  }

  private findMoveButton(item: unknown, to: SortableListMoveTarget): HTMLElement | null {
    for (const [element, entry] of this.moveButtons) {
      if (element.isConnected && entry.to === to && this.matches(entry.value, item)) {
        return element
      }
    }
    return null
  }

  // -------------------------------------------------------------------------------------------
  // Form reset

  private attachForm() {
    const params = this.getParams()
    this.formId = params.form
    const root = this.root
    if (!root) {
      this.formReset.watch(null)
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
    this.formReset.watch(form?.tagName === 'FORM' ? (form as HTMLFormElement) : null, root)
  }

  private handleReset(event: Event) {
    this.endGesture()
    if (this.session) {
      this.endSession()
      this.clearPreview()
    }
    const params = this.getParams()
    if (!sameArray(params.defaultValue, params.value, params.comparer)) {
      params.setValue(
        params.defaultValue.slice(),
        createChangeEventDetails(REASONS.none, event) as SortableListChangeEventDetails,
      )
    }
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings

  private scheduleCheck() {
    if (process.env.NODE_ENV === 'production' || this.getParams().checks === false) {
      return
    }
    this.checkTimeout.start(0, () => {
      if (this.mounted) {
        this.checkParts()
      }
    })
  }

  private checkParts() {
    const params = this.getParams()
    const { value } = params
    outer: for (let index = 0; index < value.length; index += 1) {
      for (let other = index + 1; other < value.length; other += 1) {
        if (this.matches(value[index], value[other])) {
          this.warnOnce('equal', getSortableListEqualItemsWarning(index, other))
          break outer
        }
      }
    }
    const ordered = Array.from(this.items.entries()).filter(([element]) => element.isConnected)
    ordered.sort(([a], [b]) =>
      a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    const used = new Set<number>()
    let last = -1
    let inOrder = true
    ordered.forEach(([element, entry]) => {
      const index = value.findIndex(
        (candidate, position) => !used.has(position) && this.matches(candidate, entry.value),
      )
      if (index === -1) {
        this.warnOnce('missing', SORTABLE_LIST_ITEM_NOT_IN_VALUE_WARNING)
        return
      }
      used.add(index)
      if (index < last) {
        inOrder = false
      }
      last = index
      const controls = [...this.handles.keys(), ...this.moveButtons.keys()]
      if (!controls.some((control) => contains(element, control))) {
        this.warnOnce('control', SORTABLE_LIST_NO_CONTROL_WARNING)
      }
    })
    if (!inOrder) {
      this.warnOnce('order', SORTABLE_LIST_OUT_OF_ORDER_WARNING)
    }
    if (this.getLabels().handle) {
      this.handles.forEach((entry, element) => {
        if (element.isConnected && !entry.getNamed() && element.textContent?.trim()) {
          this.warnOnce('text', SORTABLE_LIST_HANDLE_TEXT_WARNING)
        }
      })
    }
  }

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) {
      return
    }
    this.warned.add(key)
    warn(message)
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const EMPTY: readonly unknown[] = []
const REASON_LIST = [
  REASONS.drag,
  REASONS.keyboard,
  REASONS.pointer,
  REASONS.triggerPress,
  REASONS.imperativeAction,
  REASONS.none,
] as const

type ActionsRef =
  | ((actions: SortableListActions<any> | null) => void)
  | { current: SortableListActions<any> | null }
  | null
  | undefined

const sortableListOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<readonly unknown[], SortableListChangeEventReason>({
      controlled: true,
      default: EMPTY,
      reasons: REASON_LIST,
      doc: 'Every item, in order.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<readonly unknown[], SortableListChangeEventDetails>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the list shows the new order and has `data-pending`; when it rejects, the list shows the last confirmed order again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: SortableListChangeEventDetails) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to tell two items apart.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'Converts an item to the text its Handle and MoveButtons are named and announced with.',
  }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'Converts an item to the string submitted with a form.',
  }),
  canMove: /* @__PURE__ */ opt.callback<SortableListCanMove>({
    doc: 'Whether an item may be moved to a place.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal', 'grid'] as const, {
    default: 'vertical',
    doc: 'The layout the keys and the drag follow.',
  }),
  dragActivator: /* @__PURE__ */ opt.enum(['handle', 'item'] as const, {
    default: 'handle',
    doc: 'What a pointer drag starts from.',
  }),
  longPressDelay: /* @__PURE__ */ opt.number({
    default: 250,
    doc: "How long, in milliseconds, a touch on an Item's body is held before it drags.",
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to move items.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden inputs.' }),
  labels: /* @__PURE__ */ opt.value<Partial<SortableListLabels> | undefined>({
    doc: 'The texts of the names, the instructions and the announcements.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({ doc: 'A ref to imperative actions.' }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export type SortableListOptions = ResolvedOptions<typeof sortableListOptions> & {
  readonly defaultValue?: readonly unknown[] | undefined
}

/** The instance's controller, made with the state so the server renders from the options. */
export interface SortableListBox {
  controller: SortableListController | undefined
  view: () => { state: SortableListView; options: SortableListOptions }
  live: boolean
  initial: readonly unknown[] | undefined
}

/** The state as the attributes read it. */
export interface SortableListView {
  readonly value: readonly unknown[]
  readonly pending?: boolean
  readonly actionError?: unknown
  /** The controller's snapshot once the Root is bound; `null` before (the server). */
  readonly snapshot: SortableListSnapshot | null
  readonly field: FieldState
  readonly box: SortableListBox
}

const comparerOf = (options: SortableListOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality
const labelOf = (options: SortableListOptions) => options.itemToStringLabel ?? String

/** Whether the Sortable List or its Field disables it. */
const isDisabled = (state: SortableListView, options: SortableListOptions) =>
  Boolean(state.field.disabled || options.disabled)

function paramsOf(state: SortableListView, options: SortableListOptions, box: SortableListBox) {
  box.initial ??= state.value
  return {
    value: state.value,
    defaultValue: options.defaultValue ?? box.initial,
    comparer: comparerOf(options),
    itemToStringLabel: labelOf(options),
    canMove: options.canMove,
    orientation: options.orientation,
    direction: options.direction,
    dragActivator: options.dragActivator,
    longPressDelay: options.longPressDelay,
    disabled: isDisabled(state, options),
    readOnly: options.readOnly,
    labels: options.labels,
    form: options.form,
  }
}

/** The instance's controller, made with its state so the server renders its first state too. */
function controllerOf(state: SortableListView, options: SortableListOptions) {
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new SortableListController(() => {
    const view = box.view()
    return {
      ...paramsOf(view.state, view.options, box),
      setValue: (value, details) => setValues.get(box)?.(value, details),
    }
  })
  return box.controller
}

const setValues = new WeakMap<
  SortableListBox,
  (value: unknown[], details: SortableListChangeEventDetails) => void
>()

const snapshotOf = (state: SortableListView) =>
  state.snapshot ?? state.box.controller?.getSnapshot() ?? null

const labelsOf = (options: SortableListOptions) =>
  mergeTagListLabels(DEFAULT_SORTABLE_LIST_LABELS, options.labels)

const indexOf = (state: SortableListView, options: SortableListOptions, item: unknown) =>
  getSortableListIndex(state.value, item, comparerOf(options))

/** Whether `item` is being moved, and whether by a grab. */
function movingOf(state: SortableListView, options: SortableListOptions, item: unknown) {
  const snapshot = snapshotOf(state)
  const moving = Boolean(
    snapshot?.sorting && compareItemEquality(snapshot.movingValue, item, comparerOf(options)),
  )
  return { moving, grabbed: moving && Boolean(snapshot?.grabbed) }
}

/** The props an Item gives the parts inside it; `item` absent outside one. */
interface InItemProps {
  item?: unknown
  inItem?: boolean | undefined
  itemDisabled?: boolean | undefined
}

/** Whether a part's Item, or the Root, is disabled. */
const itemDisabledOf = (
  state: SortableListView,
  options: SortableListOptions,
  props: InItemProps,
) =>
  props.inItem
    ? Boolean(props.itemDisabled) || isDisabled(state, options)
    : isDisabled(state, options)

/** Whether a Handle cannot move its Item: outside an Item, disabled or read-only. */
const isHandleInert = (state: SortableListView, options: SortableListOptions, props: InItemProps) =>
  !props.inItem || itemDisabledOf(state, options, props) || options.readOnly

function getHandleLabel(state: SortableListView, options: SortableListOptions, item: unknown) {
  const labels = labelsOf(options)
  if (!labels.handle) return undefined
  return getSortableListHandleLabel(labels, {
    name: labelOf(options)(item),
    position: indexOf(state, options, item) + 1,
    count: state.value.length,
  })
}

/** Whether a MoveButton's move applies, ignoring read-only (`data-disabled` follows this). */
function moveApplies(
  state: SortableListView,
  options: SortableListOptions,
  props: InItemProps & { to: SortableListMoveTarget },
) {
  if (!props.inItem || props.itemDisabled || isDisabled(state, options)) return false
  return (
    getSortableListMoveButtonTarget({
      value: state.value,
      item: props.item,
      from: indexOf(state, options, props.item),
      to: props.to,
      canMove: options.canMove,
    }) !== null
  )
}

const instructionsOf = (options: SortableListOptions) => labelsOf(options).instructions

/** The text of the `instructions` part, which describes every Handle; `''` turns it off. */
export const getSortableListInstructions = instructionsOf

export interface SortableListApi {
  readonly controller: SortableListController
  /** Mounts the controller on the Root's element and assigns `actionsRef`; returns the undo. */
  attachRoot(element: Element): () => void
  /** Called by the renderer after every commit of the Root, its parts' first. */
  afterRender(): void
  /** Focus entered (`true`) or left the Root. */
  focusChanged(focused: boolean, event: Event): void
  /** The hidden input's focus: the first Handle that can move takes it. */
  focusFirstHandle(): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const setRef = (target: ActionsRef, value: SortableListActions<any> | null) => {
  if (typeof target === 'function') target(value)
  else if (target) target.current = value
}

function createApi(context: Context<any, any>): Omit<SortableListApi, 'fieldScope'> {
  const state = context.state as SortableListView
  const options = () => context.options as SortableListOptions
  const controller = controllerOf(state, options())
  const { box } = state
  box.view = () => ({ state: context.state as SortableListView, options: options() })
  box.live = true
  setValues.set(box, (value, details) => {
    ;(context.change as (key: string, value: unknown, init: object) => boolean)('value', value, {
      reason: details.reason,
      event: details.event,
      shared: details,
      hold: controller.holdRollBack,
    })
  })
  const field = () =>
    (context.instance.api as unknown as SortableListApi).fieldScope() as FieldLike | undefined
  const actions: SortableListActions<any> = {
    move: (item, to) => controller.move(item, to),
    cancel: () => controller.cancel(),
  }
  return {
    controller,
    attachRoot(element) {
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.mount(element as HTMLElement)
      context.set('snapshot', controller.getSnapshot())
      let current = options().actionsRef
      setRef(current, actions)
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options.actionsRef as ActionsRef
        if (next === current) return
        setRef(current, null)
        current = next
        setRef(current, actions)
      })
      return () => {
        stopRef()
        stop()
        controller.dispose()
        setRef(current, null)
      }
    },
    afterRender: () => controller.afterRender((context.state as SortableListView).value),
    focusChanged(focused, event) {
      const scope = field()
      if (!scope) return
      if (focused) {
        scope.setFocused(true)
        return
      }
      const next = (event as FocusEvent).relatedTarget as Element | null
      if (contains(event.currentTarget as Element, next)) return
      scope.setTouched(true)
      scope.setFocused(false)
      if (scope.validationMode === 'onBlur') {
        scope.validation.commit((context.state as SortableListView).value)
      }
    },
    focusFirstHandle: () => controller.focusFirstHandle(),
  }
}

const apis = new WeakMap<AnyInstance, Omit<SortableListApi, 'fieldScope'>>()
const apiOf = (part: { api: unknown }) => part.api as SortableListApi

const SORTABLE_LIST_FIELD: GroupFieldKind = {
  value: (instance) => (instance.state as unknown as SortableListView).value,
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as SortableListOptions).name,
  }),
  formValue: (value, _, __) => getSelectFieldStringValue(value, true, undefined),
  filled: (value) => hasSelectedValue(value, 'multiple', undefined),
  dirty: (value, initial) => isSelectedValueDirty(value, initial, defaultItemEquality),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as SortableListOptions).name,
}

/**
 * A Sortable List's side of its Field (`GroupFieldLink`): the Root registers the value, which its
 * hidden inputs submit; the hidden input is the Field's control.
 */
export class SortableListFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    const options = () => instance.options as SortableListOptions
    super(instance, {
      ...SORTABLE_LIST_FIELD,
      formValue: (value) =>
        getSelectFieldStringValue(value, true, options().itemToStringValue ?? String),
      filled: (value) => hasSelectedValue(value, 'multiple', options().itemToStringValue ?? String),
      dirty: (value, initial) => isSelectedValueDirty(value, initial, comparerOf(options())),
    })
  }
}

const flag = (value: unknown) => (value ? '' : undefined)
const pendingAttr = (state: SortableListView) => flag(state.pending === true)
const actionState = (state: SortableListView) => ({
  pending: state.pending === true,
  actionError: state.actionError,
})

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

const HANDLE_ATTRS = /* @__PURE__ */ (() => {
  const props = getSortableListHandleAriaProps({
    grabbed: false,
    label: undefined,
    describedBy: undefined,
  })
  return {
    keyshortcuts: String(props['aria-keyshortcuts']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

/** The part's key: a Root holds any number of Items, Handles and MoveButtons. */
const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })

/** What an Item tells the parts inside it. */
const inItemProps = () => ({
  item: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
  inItem: /* @__PURE__ */ opt.boolean({ internal: true }),
  itemDisabled: /* @__PURE__ */ opt.boolean({ internal: true }),
})

/** The author's name of a button, read to leave out the generated one. */
const nameProps = () => ({
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
})

const buttonProps = (defaults: { nativeButton: boolean; focusableWhenDisabled: boolean }) => ({
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: defaults.nativeButton,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
  focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
    default: defaults.focusableWhenDisabled,
    doc: 'Whether the button stays focusable while it cannot act.',
  }),
})

const named = (props: { 'aria-label'?: string; 'aria-labelledby'?: string }) =>
  Boolean(props['aria-label'] || props['aria-labelledby'])

/** Registers a part's element with the controller again when what it registers under changes. */
function follow(
  part: { props: object; watchProps?(fn: () => void): () => void },
  key: () => unknown,
  register: () => () => void,
) {
  let last = key()
  let stop = register()
  const stopProps = part.watchProps?.(() => {
    const next = key()
    if (Object.is(next, last)) return
    last = next
    stop()
    stop = register()
  })
  return () => {
    stopProps?.()
    stop()
  }
}
/**
 * Sortable List as a primitive (01 · The primitive): a Root that owns the value, every item in
 * order, the List of keyed Items, and inside each Item a Handle that picks it up and MoveButtons
 * that move it. `SortableListController` is its runtime, one per instance, made with the state so
 * the server renders from the options alone: the Root's `bind` mounts it and subscribes, the
 * renderer calls `afterRender()` after every commit of the Root. The renderer renders the
 * `instructions` text (while `labels.instructions` is not empty) and the `status` region as the
 * Root's last children, then its hidden inputs. The Root is its Field's control
 * (`SortableListFieldLink`).
 */
export const sortableListPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'sortable-list',
  options: sortableListOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: SortableListView) => state.value,
      disabled: isDisabled,
    }),
    /* @__PURE__ */ pressable({
      slot: 'handle',
      disabled: isHandleInert,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'moveButton',
      disabled: (state: SortableListView, options: SortableListOptions, props: any) =>
        !moveApplies(state, options, props) || options.readOnly,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
  ],
  state: () => ({
    snapshot: null as SortableListSnapshot | null,
    box: {
      controller: undefined,
      view: () => ({}) as never,
      live: false,
      initial: undefined,
    } as SortableListBox,
  }),
  api: (context) => {
    const { instance } = context
    let api = apis.get(instance)
    if (!api) apis.set(instance, (api = createApi(context as never)))
    return api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        // The Root's `id` is the author's; the List is the labelled element.
        id: () => undefined,
        'aria-labelledby': () => undefined,
        'aria-describedby': () => undefined,
        'aria-invalid': () => undefined,
        'data-disabled': (state, options) => flag(isDisabled(state, options)),
        'data-orientation': (_, options) => options.orientation,
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-empty': (state) => flag(state.value.length === 0),
        'data-sorting': (state) => flag(snapshotOf(state)?.sorting),
        'data-pending': pendingAttr,
      },
      on: {
        focusin: (event, part) => apiOf(part).focusChanged(true, eventAt(event, part.el)),
        focusout: (event, part) => apiOf(part).focusChanged(false, eventAt(event, part.el)),
      },
      bind: (el, part) => apiOf(part).attachRoot(el),
      state: (state, options) => ({
        disabled: isDisabled(state, options),
        touched: state.field.touched,
        dirty: state.field.dirty,
        valid: state.field.valid,
        filled: state.field.filled,
        focused: state.field.focused,
        orientation: options.orientation,
        readOnly: options.readOnly,
        empty: state.value.length === 0,
        sorting: Boolean(snapshotOf(state)?.sorting),
        ...actionState(state),
      }),
    }),
    list: slot({
      attrs: {
        role: 'list',
        'aria-labelledby': /* @__PURE__ */ ref('fieldLabel'),
        'aria-describedby': /* @__PURE__ */ ref('fieldDescription'),
        'data-orientation': (_, options) => options.orientation,
        'data-disabled': (state, options) => flag(isDisabled(state, options)),
        'data-empty': (state) => flag(state.value.length === 0),
        'data-sorting': (state) => flag(snapshotOf(state)?.sorting),
        'data-pending': pendingAttr,
      },
      on: {
        mousedown: (event, part) =>
          apiOf(part).controller.getListProps().onMouseDown(eventAt(event, part.el)),
        click: (event, part) =>
          apiOf(part).controller.getListProps().onClick(eventAt(event, part.el)),
      },
      bind: (el, part) => apiOf(part).controller.registerList(el as HTMLElement),
      state: (state, options) => ({
        orientation: options.orientation,
        disabled: isDisabled(state, options),
        empty: state.value.length === 0,
        sorting: Boolean(snapshotOf(state)?.sorting),
        ...actionState(state),
      }),
    }),
    item: slot({
      props: {
        key: keyProp(),
        value: /* @__PURE__ */ opt.value<unknown>({
          doc: "The item this entry shows: an entry of the Root's value.",
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the item cannot be moved.',
        }),
      },
      attrs: {
        role: 'listitem',
        'data-index': (state, options, props) => String(indexOf(state, options, props.value)),
        'data-disabled': (state, options, props) =>
          flag(props.disabled || isDisabled(state, options)),
        'data-dragging': (state, options, props) =>
          flag(movingOf(state, options, props.value).moving),
        'data-grabbed': (state, options, props) =>
          flag(movingOf(state, options, props.value).grabbed),
        'data-pending': pendingAttr,
      },
      on: {
        pointerdown: (event, part) => {
          const props = part.props as { value?: unknown; disabled?: boolean }
          const disabled = Boolean(props.disabled) || isDisabled(part.state, part.options)
          apiOf(part)
            .controller.getItemProps(props.value, { disabled })
            .onPointerDown(eventAt(event, part.el))
        },
      },
      bind: (el, part) =>
        follow(
          part,
          () => (part.props as { value?: unknown }).value,
          () =>
            apiOf(part).controller.registerItem(
              el as HTMLElement,
              (part.props as { value?: unknown }).value,
              () => Boolean((part.props as { disabled?: boolean }).disabled),
            ),
        ),
      state: (state, options, props) => {
        const { moving, grabbed } = movingOf(state, options, props.value)
        return {
          index: indexOf(state, options, props.value),
          disabled: props.disabled || isDisabled(state, options),
          dragging: moving,
          grabbed,
          ...actionState(state),
        }
      },
    }),
    handle: slot({
      props: {
        key: keyProp(),
        ...inItemProps(),
        ...nameProps(),
        ...buttonProps({ nativeButton: true, focusableWhenDisabled: true } as const),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (named(props) || !props.inItem
            ? undefined
            : getHandleLabel(state, options, props.item)) ??
          undefined,
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-pressed': (state, options, props) =>
          String(Boolean(props.inItem) && movingOf(state, options, props.item).grabbed),
        'aria-describedby': /* @__PURE__ */ ref('instructions'),
        'aria-keyshortcuts': HANDLE_ATTRS.keyshortcuts,
        'aria-disabled': (state, options, props) =>
          isHandleInert(state, options, props) ? 'true' : undefined,
        style: HANDLE_ATTRS.style,
        'data-disabled': (state, options, props) => flag(itemDisabledOf(state, options, props)),
        'data-dragging': (state, options, props) =>
          flag(props.inItem && movingOf(state, options, props.item).moving),
        'data-grabbed': (state, options, props) =>
          flag(props.inItem && movingOf(state, options, props.item).grabbed),
        'data-pending': pendingAttr,
      },
      on: {
        keydown: (event, part) => handleProps(part)?.onKeyDown(eventAt(event, part.el)),
        keyup: (event, part) => handleProps(part)?.onKeyUp(eventAt(event, part.el)),
        click: (event, part) => {
          if (!isHandleInert(part.state, part.options, part.props as InItemProps)) {
            handleProps(part)?.onClick(eventAt(event, part.el))
          }
        },
        blur: (event, part) => handleProps(part)?.onBlur(eventAt(event, part.el)),
        pointerdown: (event, part) => handleProps(part)?.onPointerDown(eventAt(event, part.el)),
      },
      bind: (el, part) => {
        const props = () => part.props as InItemProps & { 'aria-label'?: string }
        if (!props().inItem) {
          apiOf(part).controller.warnPartOutsideItem('Handle')
          return undefined
        }
        return follow(
          part,
          () => props().item,
          () =>
            apiOf(part).controller.registerHandle(el as HTMLElement, props().item, () =>
              named(props()),
            ),
        )
      },
      state: (state, options, props) => {
        const { moving, grabbed } = props.inItem
          ? movingOf(state, options, props.item)
          : { moving: false, grabbed: false }
        const part = {
          disabled: itemDisabledOf(state, options, props),
          dragging: moving,
          grabbed,
          ...actionState(state),
        }
        return Object.assign(part, { [HELD]: isHandleInert(state, options, props) }) as typeof part
      },
    }),
    moveButton: slot({
      props: {
        key: keyProp(),
        to: /* @__PURE__ */ opt.value<SortableListMoveTarget>({
          required: true,
          doc: 'Where the button moves its Item: one place back or forward, or to the start or the end.',
        }),
        ...inItemProps(),
        ...nameProps(),
        ...buttonProps({ nativeButton: true, focusableWhenDisabled: true } as const),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (named(props) || !props.inItem
            ? undefined
            : getSortableListMoveLabel(
                props.to,
                options.orientation,
                options.direction,
                labelsOf(options),
                labelOf(options)(props.item),
              ) || undefined),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-disabled': (state, options, props) =>
          !moveApplies(state, options, props) || options.readOnly ? 'true' : undefined,
        'data-to': (_, __, props) => props.to,
        'data-disabled': (state, options, props) =>
          flag(!moveApplies(state, options, props) && !options.readOnly),
        'data-pending': pendingAttr,
      },
      on: {
        click: (event, part) => {
          const props = part.props as InItemProps & { to: SortableListMoveTarget }
          const { state, options } = part as unknown as {
            state: SortableListView
            options: SortableListOptions
          }
          if (!props.inItem || !moveApplies(state, options, props) || options.readOnly) return
          apiOf(part)
            .controller.getMoveButtonProps(props.item, props.to)
            .onClick(eventAt(event, part.el))
        },
      },
      bind: (el, part) => {
        const props = () => part.props as InItemProps & { to: SortableListMoveTarget }
        if (!props().inItem) {
          apiOf(part).controller.warnPartOutsideItem('MoveButton')
          return undefined
        }
        return follow(
          part,
          () => `${String(props().to)}`,
          () =>
            apiOf(part).controller.registerMoveButton(el as HTMLElement, props().item, props().to),
        )
      },
      state: (state, options, props) => {
        const applies = moveApplies(state, options, props)
        const part = {
          to: props.to,
          disabled: !applies && !options.readOnly,
          ...actionState(state),
        }
        return Object.assign(part, { [HELD]: !applies || options.readOnly }) as typeof part
      },
    }),
    instructions: slot({
      attrs: { hidden: '' },
      present: (_, options) => Boolean(instructionsOf(options)),
      instant: true,
      state: (_, options) => ({ text: instructionsOf(options) }),
    }),
    status: slot({
      attrs: STATUS_ATTRS,
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }),
})

function handleProps(part: { api: unknown; props: object }) {
  const props = part.props as InItemProps
  if (!props.inItem) return undefined
  const { controller } = apiOf(part)
  const api = part as unknown as { state: SortableListView; options: SortableListOptions }
  return controller.getHandleProps(props.item, {
    disabled: isHandleInert(api.state, api.options, props),
  })
}

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const sortableListTags = {
  root: 'div',
  list: 'ol',
  item: 'li',
  handle: 'button',
  moveButton: 'button',
  instructions: 'span',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const sortableListSamples = {
  value: [['apples', 'bananas', 'cherries'], []],
  defaultValue: [undefined, ['kiwis', 'limes']],
  name: [undefined, 'fruits'],
  labels: [undefined, { instructions: '' }],
}

export const sortableListTree: PartTree = {
  component: 'SortableList',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Fruits'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: {
          'aria-label': { when: '!field', value: 'Fruits' },
          value: 'value',
          defaultValue: 'defaultValue',
        },
        handlers: { onValueChange: 'value?' },
        children: [
          {
            part: 'List',
            fn: { args: ['$item', '$index'] },
            children: [
              {
                part: 'Item',
                bind: {
                  key: '$item',
                  value: '$item',
                  disabled: { when: ['itemDisabled', '$index=0'], value: true, otherwise: false },
                },
                children: [
                  { part: 'Handle' },
                  { read: '$item' },
                  { part: 'MoveButton', props: { to: 'previous' }, children: ['Up'] },
                  { part: 'MoveButton', props: { to: 'next' }, children: ['Down'] },
                ],
              },
            ],
          },
        ],
      },
      { part: 'Field.Description', children: ['Drag to reorder'] },
    ],
  },
}
