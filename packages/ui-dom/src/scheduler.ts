import {
  EMPTY_SCHEDULER_INTERACTION,
  REASONS,
  applySchedulerGrabKey,
  applySchedulerPointerDelta,
  canMoveSchedulerEvent,
  createChangeEventDetails,
  extendSchedulerSelection,
  getSchedulerAnnouncement,
  getSchedulerDefaultSelection,
  getSchedulerEventRange,
  getSchedulerExtendTarget,
  getSchedulerGrabKeyAction,
  getSchedulerKeyTarget,
  getSchedulerNavigation,
  getSchedulerSegmentSlot,
  isSameSchedulerRange,
  isSchedulerDateOnly,
  isSchedulerRangeAvailable,
  offsetSchedulerSlot,
  parseSchedulerTime,
  placeSchedulerEvent,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  DateString,
  DateTimeString,
  SchedulerAnnouncement,
  SchedulerDateChangeReason,
  SchedulerEvent,
  SchedulerEventActionReason,
  SchedulerEventChange,
  SchedulerEventChangeReason,
  SchedulerHandleKind,
  SchedulerInteraction,
  SchedulerModel,
  SchedulerPreview,
  SchedulerRange,
  SchedulerSegment,
  SchedulerValueChangeReason,
  SchedulerView,
  SchedulerViewChangeReason,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { getTodayDate } from './calendar'
import { autoScrollOnDrag } from './drag-auto-scroll'
import { INTERACTIVE_SELECTOR } from './interactive'
import { LiveStatus } from './live-status'
import { Frame, Timeout } from './popups/timeout'
import { isTouchLikePointerType } from './press-and-hold'

/**
 * The DOM glue of Scheduler (`docs/design/log/scheduler.md`, decision 63) on core's `scheduler`
 * model: the delegated keys, pointer gestures (capture, the 4 px threshold, the touch hold,
 * auto-scroll), click-to-place, the keyboard grab, the status region, the focus moves after a
 * commit, the hover and focus attributes of an event's parts, today and now after mount with
 * the minute timer, and the development warnings. The adapters render the parts from the core
 * model and this snapshot and hand the Grid's and the Agenda's events to the `handle*` methods.
 */

/** A drag starts after this distance in CSS pixels (row 53). */
export const SCHEDULER_DRAG_THRESHOLD = 4
/** A touch hold is lost when the finger moves more than this before it fires (row 19). */
export const SCHEDULER_HOLD_DISTANCE = 8
/** The debounce of the step, drop and resize messages (row 67). */
export const SCHEDULER_STATUS_DELAY = 300

export interface SchedulerControllerParams {
  model: SchedulerModel
  /** Whether `today` is a prop; otherwise the controller reads it after mount. */
  todayProp: boolean
  /** Whether `now` is a prop; otherwise the controller reads it after mount and each minute. */
  nowProp: boolean
  timeZone: string | undefined
  scrollToTime: string | undefined
  longPressDelay: number
  setDate(date: DateString, details: ChangeEventDetails<SchedulerDateChangeReason>): void
  setView(view: SchedulerView, details: ChangeEventDetails<SchedulerViewChangeReason>): void
  setValue(
    value: SchedulerRange | null,
    details: ChangeEventDetails<SchedulerValueChangeReason>,
  ): void
  onEventChange(
    change: SchedulerEventChange,
    details: ChangeEventDetails<SchedulerEventChangeReason>,
  ): void
}

export interface SchedulerSnapshot {
  version: number
  interaction: SchedulerInteraction
  /** Read after mount when there is no `today` prop. */
  today: DateString | null
  /** Read after mount, and each minute, when there is no `now` prop. */
  now: DateTimeString | null
  /** The Heading's id while one is rendered. */
  headingId: string | null
}

export interface SchedulerEventEntry {
  event: SchedulerEvent
  segment: SchedulerSegment | undefined
  disabled: boolean
  inAgenda: boolean
  onAction?: ((details: ChangeEventDetails<SchedulerEventActionReason>) => void) | undefined
}

export interface SchedulerHandleEntry {
  event: SchedulerEvent
  segment: SchedulerSegment | undefined
  handle: SchedulerHandleKind
}

type Part =
  | { type: 'handle'; element: HTMLElement; entry: SchedulerHandleEntry }
  | { type: 'event'; element: HTMLElement; entry: SchedulerEventEntry; interactive: boolean }
  | { type: 'slot'; element: HTMLElement; slot: string; interactive: boolean }

interface Gesture {
  pointerId: number
  kind: SchedulerHandleKind | 'select'
  touch: boolean
  needsHold: boolean
  held: boolean
  started: boolean
  canceled: boolean
  startX: number
  startY: number
  lastX: number
  lastY: number
  rect: DOMRect
  origin: string
  originElement: HTMLElement
  scroll: HTMLElement | null
  scrollTop: number
  scrollLeft: number
  event: SchedulerEvent | null
  original: SchedulerRange | null
  range: SchedulerRange | null
  capture: Element
  listeners: AbortController
}

interface Grab {
  event: SchedulerEvent
  handle: SchedulerHandleKind
  element: HTMLElement
  original: SchedulerRange
  range: SchedulerRange
  pointer: boolean
  slot: string
  listeners: AbortController
}

interface Restore {
  eventId: string
  handle: SchedulerHandleKind
  slot: string
}

const EDITABLE_SELECTOR =
  'input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]'

export class SchedulerController {
  private snapshot: SchedulerSnapshot = {
    version: 0,
    interaction: EMPTY_SCHEDULER_INTERACTION,
    today: null,
    now: null,
    headingId: null,
  }

  private readonly listeners = new Set<() => void>()
  private readonly status = new LiveStatus()
  private readonly statusTimeout = new Timeout()
  private readonly holdTimeout = new Timeout()
  private readonly nowTimeout = new Timeout()
  private readonly scrollFrame = new Frame()
  private readonly retryFrame = new Frame()
  private readonly warned = new Set<string>()

  private readonly slots = new Map<string, HTMLElement>()
  private readonly slotOf = new WeakMap<Element, string>()
  private readonly events = new Map<Element, () => SchedulerEventEntry>()
  private readonly handles = new Map<Element, () => SchedulerHandleEntry>()
  private readonly disabledEvents = new Map<string, number>()

  private root: HTMLElement | null = null
  private grid: HTMLElement | null = null
  private mounted = false
  private mountListeners: AbortController | null = null

  private activeSlot: string | null = null
  private hoveredEvent: string | null = null
  private focusedEvent: string | null = null
  private selection: { anchor: string; head: string } | null = null
  private gesture: Gesture | null = null
  private grab: Grab | null = null
  /** A pointer press on the Grid during a grab: it places or cancels on release (row 54). */
  private placing: { pointerId: number; x: number; y: number } | null = null
  private suppressClick = false
  private restore: Restore | null = null
  private pendingFocus: string | null = null
  private initialScroll = true

  constructor(private readonly getParams: () => SchedulerControllerParams) {}

  // -------------------------------------------------------------------------------------------
  // Subscription

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.snapshot

  private emit(patch: Partial<Omit<SchedulerSnapshot, 'version' | 'interaction'>> = {}) {
    const interaction: SchedulerInteraction = {
      activeSlot: this.activeSlot,
      preview: this.getPreview(),
      grabbed: this.grab ? { eventId: this.grab.event.id, handle: this.grab.handle } : null,
      hoveredEvent: this.hoveredEvent,
      focusedEvent: this.focusedEvent,
      disabledEvents: this.getDisabledEvents(),
    }
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      version: this.snapshot.version + 1,
      interaction,
    }
    for (const listener of this.listeners) {
      listener()
    }
  }

  private disabledCache: { key: string; set: ReadonlySet<string> } = {
    key: '',
    set: new Set(),
  }

  private getDisabledEvents(): ReadonlySet<string> {
    const ids = Array.from(this.disabledEvents.keys()).sort()
    const key = ids.join('\u0000')
    if (key !== this.disabledCache.key) {
      this.disabledCache = { key, set: new Set(ids) }
    }
    return this.disabledCache.set
  }

  private getPreview(): SchedulerPreview | null {
    const model = this.getParams().model
    const gesture = this.gesture
    if (gesture?.started && !gesture.canceled && gesture.range) {
      return {
        kind: gesture.kind === 'select' ? 'select' : gesture.kind === 'move' ? 'move' : 'resize',
        range: gesture.range,
        invalid: !isSchedulerRangeAvailable(model, gesture.range),
        eventId: gesture.event?.id,
      }
    }
    if (this.grab) {
      return {
        kind: this.grab.handle === 'move' ? 'move' : 'resize',
        range: this.grab.range,
        invalid: !isSchedulerRangeAvailable(model, this.grab.range),
        eventId: this.grab.event.id,
      }
    }
    if (this.selection) {
      const range = extendSchedulerSelection(
        this.selection.anchor,
        this.selection.head,
        model.slotDuration,
      )
      return { kind: 'select', range, invalid: !isSchedulerRangeAvailable(model, range) }
    }
    return null
  }

  // -------------------------------------------------------------------------------------------
  // Parts

  registerSlot(slot: string, element: HTMLElement) {
    this.slots.set(slot, element)
    this.slotOf.set(element, slot)
    return () => {
      if (this.slots.get(slot) === element) {
        this.slots.delete(slot)
      }
      this.slotOf.delete(element)
    }
  }

  registerEvent(element: HTMLElement, getEntry: () => SchedulerEventEntry) {
    this.events.set(element, getEntry)
    return () => {
      this.events.delete(element)
    }
  }

  registerHandle(element: HTMLElement, getEntry: () => SchedulerHandleEntry) {
    this.handles.set(element, getEntry)
    return () => {
      this.handles.delete(element)
    }
  }

  registerGrid(element: HTMLElement) {
    this.grid = element
    return () => {
      if (this.grid === element) {
        this.grid = null
      }
    }
  }

  /** An Event part's `disabled` prop, which its handles follow (row 37). */
  setEventDisabled(id: string, disabled: boolean) {
    const count = this.disabledEvents.get(id) ?? 0
    if (!disabled) {
      return () => {}
    }
    this.disabledEvents.set(id, count + 1)
    if (count === 0) {
      this.queueEmit()
    }
    return () => {
      const current = this.disabledEvents.get(id) ?? 0
      if (current <= 1) {
        this.disabledEvents.delete(id)
        this.queueEmit()
      } else {
        this.disabledEvents.set(id, current - 1)
      }
    }
  }

  private emitQueued = false

  private queueEmit() {
    if (this.emitQueued) {
      return
    }
    this.emitQueued = true
    queueMicrotask(() => {
      this.emitQueued = false
      this.emit()
    })
  }

  setHeadingId(id: string | null) {
    if (this.snapshot.headingId !== id) {
      this.emit({ headingId: id })
    }
  }

  setStatusElement = (element: HTMLElement | null) => {
    this.status.setStatusElement(element)
  }

  getStatusProps() {
    return this.status.getStatusProps()
  }

  // -------------------------------------------------------------------------------------------
  // Lifecycle

  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    this.mountListeners?.abort()
    const listeners = new AbortController()
    this.mountListeners = listeners
    const params = this.getParams()
    const patch: Partial<SchedulerSnapshot> = {}
    if (!params.todayProp) {
      patch.today = getTodayDate(params.timeZone)
    }
    if (!params.nowProp) {
      patch.now = getNowDateTime(params.timeZone)
    }
    if (root) {
      const doc = ownerDocument(root)
      doc.addEventListener('visibilitychange', this.handleVisibilityChange, {
        signal: listeners.signal,
      })
    }
    if (patch.today !== undefined || patch.now !== undefined) {
      this.emit(patch)
    }
    this.scheduleNow()
    this.sync()
  }

  /** After every render: focus moves waiting for the adapter, the initial scroll and the warnings. */
  sync() {
    if (!this.mounted) {
      return
    }
    this.tryRestore(false)
    this.tryPendingFocus(false)
    if (this.initialScroll && this.slots.size > 0) {
      const params = this.getParams()
      const time = params.scrollToTime ?? this.getCurrentHour()
      if (time) {
        this.initialScroll = false
        this.scrollToTime(time)
      }
    }
    if (!this.getParams().nowProp && !this.nowTimeout.isStarted()) {
      this.scheduleNow()
    }
    this.checkProps()
  }

  dispose() {
    this.endGesture(true)
    this.endGrab(false)
    this.selection = null
    this.mounted = false
    this.mountListeners?.abort()
    this.mountListeners = null
    this.statusTimeout.clear()
    this.holdTimeout.clear()
    this.nowTimeout.clear()
    this.scrollFrame.cancel()
    this.retryFrame.cancel()
    this.restore = null
    this.pendingFocus = null
    this.initialScroll = true
  }

  // -------------------------------------------------------------------------------------------
  // Now (rows 40, 69)

  private handleVisibilityChange = () => {
    const doc = this.root ? ownerDocument(this.root) : null
    if (!doc || this.getParams().nowProp) {
      return
    }
    if (doc.hidden) {
      this.nowTimeout.clear()
      return
    }
    this.emit({ now: getNowDateTime(this.getParams().timeZone) })
    this.scheduleNow()
  }

  private scheduleNow() {
    if (!this.mounted || this.getParams().nowProp) {
      this.nowTimeout.clear()
      return
    }
    const doc = this.root ? ownerDocument(this.root) : null
    if (doc?.hidden) {
      return
    }
    const delay = 60_000 - (Date.now() % 60_000)
    this.nowTimeout.start(delay, () => {
      if (doc?.hidden) {
        return
      }
      const params = this.getParams()
      const patch: Partial<SchedulerSnapshot> = { now: getNowDateTime(params.timeZone) }
      if (!params.todayProp) {
        patch.today = getTodayDate(params.timeZone)
      }
      this.emit(patch)
      this.scheduleNow()
    })
  }

  private getCurrentHour(): string | undefined {
    const now = this.getParams().model.now ?? this.snapshot.now
    return now ? `${now.slice(11, 13)}:00` : undefined
  }

  // -------------------------------------------------------------------------------------------
  // Actions (row 65)

  readonly actions = {
    next: () => this.navigate(1, undefined, REASONS.imperativeAction),
    previous: () => this.navigate(-1, undefined, REASONS.imperativeAction),
    today: () => this.goToToday(undefined, REASONS.imperativeAction),
    goTo: (date: DateString) => {
      this.getParams().setDate(date, createChangeEventDetails(REASONS.imperativeAction))
    },
    setView: (view: SchedulerView) => {
      this.getParams().setView(view, createChangeEventDetails(REASONS.imperativeAction))
    },
    moveEvent: (id: string, start: SchedulerRange['start'], end: SchedulerRange['end']) => {
      const event = this.getParams().model.eventsById.get(id)
      if (!event) {
        return
      }
      this.commitEventChange(
        event,
        'move',
        getSchedulerEventRange(event),
        { start, end },
        REASONS.imperativeAction,
        undefined,
      )
    },
    selectRange: (range: SchedulerRange) => {
      this.getParams().setValue(range, createChangeEventDetails(REASONS.imperativeAction))
    },
    clearSelection: () => {
      this.selection = null
      this.getParams().setValue(null, createChangeEventDetails(REASONS.imperativeAction))
    },
    scrollToTime: (time: string) => this.scrollToTime(time),
    focusEvent: (id: string) => {
      for (const [element, getEntry] of this.events) {
        if (getEntry().event.id === id && element.isConnected) {
          ;(element as HTMLElement).focus()
          return
        }
      }
    },
  }

  /** The PrevButton (`-1`) and the NextButton (`1`). */
  navigate(
    direction: -1 | 1,
    event: Event | undefined,
    reason: SchedulerDateChangeReason = direction < 0 ? REASONS.previousPress : REASONS.nextPress,
  ) {
    const { model, setDate } = this.getParams()
    if (!model.date || (model.disabled && reason !== REASONS.imperativeAction)) {
      return
    }
    setDate(
      getSchedulerNavigation(model.view, model.date, direction, model.agendaDays),
      createChangeEventDetails(reason, event),
    )
  }

  /** The TodayButton. */
  goToToday(event: Event | undefined, reason: SchedulerDateChangeReason = REASONS.todayPress) {
    const { model, setDate } = this.getParams()
    const today = model.today
    if (!today || (model.disabled && reason !== REASONS.imperativeAction)) {
      return
    }
    setDate(today, createChangeEventDetails(reason, event))
  }

  scrollToTime(time: string) {
    const model = this.getParams().model
    const minutes = parseSchedulerTime(time)
    if (minutes === null || !model.timeGrid || model.days.length === 0) {
      return
    }
    const row = Math.max(
      0,
      Math.min(
        model.slots.rowCount - 1,
        Math.floor((minutes - model.slots.min) / model.slotDuration),
      ),
    )
    const slot = `${model.days[0].date}T${formatMinutes(model.slots.starts[row])}`
    const element = this.slots.get(slot)
    if (!element) {
      return
    }
    const container = findScrollContainer(element, 'block')
    if (!container) {
      return
    }
    const padding =
      Number.parseFloat(ownerWindow(container).getComputedStyle(container).scrollPaddingTop) || 0
    const offset =
      element.getBoundingClientRect().top - container.getBoundingClientRect().top - padding
    container.scrollTop += offset
  }

  // -------------------------------------------------------------------------------------------
  // Finding the parts of an event target

  private findPart(target: EventTarget | null): Part | null {
    let element = target instanceof Element ? target : null
    let interactive = false
    const boundary = this.root
    while (element) {
      const handle = this.handles.get(element)
      if (handle) {
        return { type: 'handle', element: element as HTMLElement, entry: handle() }
      }
      const entry = this.events.get(element)
      if (entry) {
        return { type: 'event', element: element as HTMLElement, entry: entry(), interactive }
      }
      const slot = this.slotOf.get(element)
      if (slot !== undefined) {
        return { type: 'slot', element: element as HTMLElement, slot, interactive }
      }
      if (element.matches(INTERACTIVE_SELECTOR)) {
        interactive = true
      }
      if (element === boundary) {
        return null
      }
      element = element.parentElement
    }
    return null
  }

  private slotOfSegment(segment: SchedulerSegment | undefined) {
    return segment ? getSchedulerSegmentSlot(this.getParams().model, segment) : null
  }

  private focusSlot(slot: string) {
    const element = this.slots.get(slot)
    if (!element) {
      return false
    }
    element.focus()
    this.setActiveSlot(slot)
    return true
  }

  private setActiveSlot(slot: string | null) {
    if (this.activeSlot !== slot) {
      this.activeSlot = slot
      this.emit()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Focus and hover (rows 36, 57)

  handleFocusIn(event: FocusEvent) {
    const part = this.findPart(getTarget(event))
    const restore = this.restore
    if (
      restore &&
      !(
        part?.type === 'handle' &&
        part.entry.event.id === restore.eventId &&
        part.entry.handle === restore.handle
      )
    ) {
      // Focus moved on by the user: a later retry must not take it back.
      this.restore = null
    }
    if (!part) {
      return
    }
    let changed = false
    if (part.type === 'slot' && !part.interactive) {
      if (this.activeSlot !== part.slot) {
        this.activeSlot = part.slot
        changed = true
      }
    } else if (part.type === 'event' || part.type === 'handle') {
      const id = part.entry.event.id
      if (this.focusedEvent !== id) {
        this.focusedEvent = id
        changed = true
      }
      if (part.type === 'event' && !part.interactive && !part.entry.inAgenda) {
        const slot = this.slotOfSegment(part.entry.segment)
        if (slot && this.activeSlot !== slot) {
          this.activeSlot = slot
          changed = true
        }
      }
    }
    if (changed) {
      this.emit()
    }
  }

  handleFocusOut(event: FocusEvent) {
    const next = this.findPart(event.relatedTarget)
    const nextId = next && next.type !== 'slot' ? next.entry.event.id : null
    if (
      this.grab &&
      getTarget(event) === this.grab.element &&
      event.relatedTarget !== this.grab.element &&
      !this.placing
    ) {
      this.cancelGrab()
    }
    if (this.focusedEvent !== nextId) {
      this.focusedEvent = nextId
      this.emit()
    }
  }

  handlePointerOver(event: PointerEvent | MouseEvent) {
    const part = this.findPart(getTarget(event))
    const id = part && part.type !== 'slot' ? part.entry.event.id : null
    if (id !== null && this.hoveredEvent !== id) {
      this.hoveredEvent = id
      this.emit()
    }
  }

  handlePointerOut(event: PointerEvent | MouseEvent) {
    const part = this.findPart(event.relatedTarget)
    const id = part && part.type !== 'slot' ? part.entry.event.id : null
    if (this.hoveredEvent !== id) {
      this.hoveredEvent = id
      this.emit()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keys (rows 48 to 52)

  handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) {
      return
    }
    const target = getTarget(event) as Element | null
    if (target instanceof Element && target.closest(EDITABLE_SELECTOR)) {
      return
    }
    const { model } = this.getParams()

    if (this.gesture?.started && event.key === 'Escape') {
      this.cancelGesture()
      event.preventDefault()
      event.stopPropagation()
      return
    }

    const part = this.findPart(target)
    if (this.grab && part?.type === 'handle' && part.element === this.grab.element) {
      this.handleGrabKey(event)
      return
    }
    if (!part) {
      return
    }

    if (part.type === 'handle') {
      if ((event.key === 'Enter' || event.key === ' ') && !hasModifier(event)) {
        if (this.pickUp(part.element, part.entry, false)) {
          event.preventDefault()
        }
        return
      }
      const slot = this.slotOfSegment(part.entry.segment)
      if (slot) {
        this.handleGridKey(event, slot, false)
      }
      return
    }

    if (part.type === 'event') {
      if (part.interactive) {
        return
      }
      if ((event.key === 'Enter' || event.key === ' ') && !hasModifier(event)) {
        event.preventDefault()
        this.activate(part.entry, event, REASONS.keyboard)
        return
      }
      if (part.entry.inAgenda) {
        return
      }
      const slot = this.slotOfSegment(part.entry.segment)
      if (slot) {
        this.handleGridKey(event, slot, false)
      }
      return
    }

    if (part.interactive || model.view === 'agenda') {
      return
    }
    this.handleGridKey(event, part.slot, true)
  }

  private handleGridKey(event: KeyboardEvent, from: string, onSlot: boolean) {
    const { model } = this.getParams()
    const key = event.key
    const canSelect = !model.readOnly && !model.disabled

    if (onSlot && key === 'Escape') {
      if (this.selection) {
        this.selection = null
        event.preventDefault()
        event.stopPropagation()
        this.emit()
      }
      return
    }

    if (onSlot && (key === 'Enter' || key === ' ') && !hasModifier(event)) {
      event.preventDefault()
      if (!canSelect) {
        return
      }
      const range = this.selection
        ? extendSchedulerSelection(this.selection.anchor, this.selection.head, model.slotDuration)
        : getSchedulerDefaultSelection(model, from)
      this.selection = null
      this.commitSelection(range, event, REASONS.keyboard)
      this.emit()
      return
    }

    if (onSlot && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const isExtendKey =
        key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight'
      if (isExtendKey) {
        const timedSlot = !isSchedulerDateOnly(from)
        const vertical = key === 'ArrowUp' || key === 'ArrowDown'
        if (timedSlot !== vertical) {
          // Shift with the other axis is not a selection key; navigate as without Shift.
        } else {
          event.preventDefault()
          if (!canSelect) {
            return
          }
          const selection = this.selection ?? { anchor: from, head: from }
          const head = getSchedulerExtendTarget(model, selection.head, key)
          if (head) {
            this.selection = { anchor: selection.anchor, head }
            this.focusSlot(head)
          } else {
            this.selection = selection
          }
          this.emit()
          return
        }
      }
    }

    const target = getSchedulerKeyTarget(model, from, key, {
      shiftKey: event.shiftKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
    })
    const isNavigationKey =
      key === 'ArrowUp' ||
      key === 'ArrowDown' ||
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === 'Home' ||
      key === 'End' ||
      key === 'PageUp' ||
      key === 'PageDown'
    if (
      !isNavigationKey ||
      event.altKey ||
      ((event.ctrlKey || event.metaKey) && key !== 'Home' && key !== 'End')
    ) {
      return
    }
    event.preventDefault()
    if (!target) {
      return
    }
    if (this.selection) {
      this.selection = null
      this.emit()
    }
    if (target.date) {
      if (model.disabled) {
        return
      }
      const details = createChangeEventDetails(REASONS.keyboard, event)
      this.getParams().setDate(target.date, details)
      if (details.isCanceled) {
        return
      }
      this.pendingFocus = target.slot
      this.activeSlot = target.slot
      this.emit()
      this.scheduleRetries()
      return
    }
    this.focusSlot(target.slot)
  }

  private handleGrabKey(event: KeyboardEvent) {
    const grab = this.grab!
    const { model } = this.getParams()
    const action = getSchedulerGrabKeyAction(event.key, event, {
      handle: grab.handle,
      allDay: isSchedulerDateOnly(grab.range.start),
      snapDuration: model.snapDuration,
      largeStep: model.largeStep,
    })
    if (!action) {
      return
    }
    event.preventDefault()
    if (action.type === 'cancel') {
      event.stopPropagation()
      this.cancelGrab()
      return
    }
    if (action.type === 'drop') {
      this.drop(event, REASONS.keyboard)
      return
    }
    if (action.type === 'none') {
      return
    }
    const next = applySchedulerGrabKey(model, grab.range, grab.handle, action)
    if (!next) {
      return
    }
    grab.range = next
    this.emit()
    this.announceLater({ type: 'step', range: next })
  }

  // -------------------------------------------------------------------------------------------
  // The grab (rows 7, 51, 52, 54)

  private pickUp(element: HTMLElement, entry: SchedulerHandleEntry, pointer: boolean) {
    const { model } = this.getParams()
    const event = model.eventsById.get(entry.event.id) ?? entry.event
    if (!canMoveSchedulerEvent(model, event, this.getDisabledEvents())) {
      return false
    }
    if (this.grab) {
      this.endGrab(false)
    }
    this.selection = null
    const range = getSchedulerEventRange(event)
    const listeners = new AbortController()
    const doc = ownerDocument(element)
    doc.addEventListener('pointerdown', this.handleGrabOutsidePress, {
      capture: true,
      signal: listeners.signal,
    })
    doc.addEventListener('pointerup', this.handleGrabPointerUp, { signal: listeners.signal })
    if (pointer) {
      doc.addEventListener('pointermove', this.handleGrabPointerMove, { signal: listeners.signal })
    }
    this.grab = {
      event,
      handle: entry.handle,
      element,
      original: range,
      range,
      pointer,
      slot: this.slotOfSegment(entry.segment) ?? '',
      listeners,
    }
    if (activeElement(doc) !== element) {
      element.focus()
    }
    this.emit()
    this.announceNow({
      type: 'pickedUp',
      kind: entry.handle === 'move' ? 'move' : 'resize',
      title: event.title,
      range,
    })
    return true
  }

  private endGrab(announceCancel: boolean) {
    const grab = this.grab
    if (!grab) {
      return
    }
    grab.listeners.abort()
    this.grab = null
    this.placing = null
    this.emit()
    if (announceCancel) {
      this.announceNow({ type: grab.handle === 'move' ? 'moveCanceled' : 'resizeCanceled' })
    }
  }

  private cancelGrab() {
    this.endGrab(true)
  }

  private drop(event: Event, reason: SchedulerEventChangeReason) {
    const grab = this.grab
    if (!grab) {
      return
    }
    const { model } = this.getParams()
    const range = grab.range
    this.endGrab(false)
    if (!isSchedulerRangeAvailable(model, range)) {
      this.announceNow({ type: 'unavailable' })
      return
    }
    const committed = this.commitEventChange(
      grab.event,
      grab.handle,
      grab.original,
      range,
      reason,
      event,
    )
    if (committed) {
      this.restore = { eventId: grab.event.id, handle: grab.handle, slot: grab.slot }
      this.scheduleRetries()
      this.tryRestore(false)
    }
  }

  private handleGrabOutsidePress = (event: PointerEvent) => {
    const grid = this.grid ?? this.root
    if (this.grab && grid && !contains(grid, getTarget(event) as Element | null)) {
      this.cancelGrab()
    }
  }

  /** The release of a press made during a grab: on the handle it cancels, on a Slot it drops. */
  private handleGrabPointerUp = (event: PointerEvent) => {
    const press = this.placing
    this.placing = null
    const grab = this.grab
    if (!grab || !press || press.pointerId !== event.pointerId) {
      return
    }
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= SCHEDULER_DRAG_THRESHOLD) {
      return
    }
    const part = this.findPart(getTarget(event))
    if (part?.type === 'handle' && part.element === grab.element) {
      this.suppressClick = true
      this.cancelGrab()
      return
    }
    const slot = this.getPlacementSlot(part)
    if (slot) {
      this.suppressClick = true
      this.place(slot, event)
    }
  }

  private getPlacementSlot(part: Part | null) {
    if (part?.type === 'slot') {
      return part.slot
    }
    if (part?.type === 'event' && !part.entry.inAgenda) {
      return this.slotOfSegment(part.entry.segment)
    }
    return null
  }

  /** Drops the grabbed event on a slot (row 54); a slot it cannot go to changes nothing. */
  private place(slot: string, event: Event) {
    const grab = this.grab
    if (!grab) {
      return
    }
    const next = placeSchedulerEvent(this.getParams().model, grab.original, grab.handle, slot)
    if (next) {
      grab.range = next
      this.drop(event, REASONS.pointer)
    }
  }

  private handleGrabPointerMove = (event: PointerEvent) => {
    const grab = this.grab
    if (!grab || !grab.pointer) {
      return
    }
    const slot = this.getPlacementSlot(this.findPart(getTarget(event)))
    if (!slot) {
      return
    }
    const next = placeSchedulerEvent(this.getParams().model, grab.original, grab.handle, slot)
    if (next && !isSameSchedulerRange(next, grab.range)) {
      grab.range = next
      this.emit()
    }
  }

  private commitEventChange(
    event: SchedulerEvent,
    handle: SchedulerHandleKind,
    previous: SchedulerRange,
    range: SchedulerRange,
    reason: SchedulerEventChangeReason,
    nativeEvent: Event | undefined,
  ) {
    if (isSameSchedulerRange(previous, range)) {
      return false
    }
    const change: SchedulerEventChange = {
      id: event.id,
      kind: handle,
      start: range.start,
      end: range.end,
      previous: { start: previous.start, end: previous.end },
    }
    const details = createChangeEventDetails(reason, nativeEvent)
    this.getParams().onEventChange(change, details)
    if (details.isCanceled) {
      return false
    }
    if (reason !== REASONS.imperativeAction) {
      this.announceLater(
        handle === 'move'
          ? { type: 'moved', title: event.title, previous, range }
          : {
              type: handle === 'resize-start' ? 'resizedStart' : 'resizedEnd',
              title: event.title,
              range,
            },
      )
    }
    return true
  }

  // -------------------------------------------------------------------------------------------
  // Focus after a commit (row 57)

  private scheduleRetries() {
    const win = this.root ? ownerWindow(this.root) : null
    queueMicrotask(() => {
      this.tryRestore(false)
      this.tryPendingFocus(false)
    })
    if (win) {
      this.retryFrame.request(() => {
        this.tryRestore(true)
        this.tryPendingFocus(true)
      })
    }
  }

  private tryRestore(final: boolean) {
    const restore = this.restore
    if (!restore) {
      return
    }
    for (const [element, getEntry] of this.handles) {
      const entry = getEntry()
      if (
        entry.event.id === restore.eventId &&
        entry.handle === restore.handle &&
        element.isConnected
      ) {
        const doc = ownerDocument(element)
        if (activeElement(doc) !== element) {
          ;(element as HTMLElement).focus()
        }
        const slot = this.slotOfSegment(entry.segment)
        if (slot) {
          this.setActiveSlot(slot)
        }
        if (final) {
          this.restore = null
        }
        return
      }
    }
    if (final) {
      this.restore = null
      this.focusSlot(restore.slot)
    }
  }

  private tryPendingFocus(final: boolean) {
    const slot = this.pendingFocus
    if (!slot) {
      return
    }
    if (this.focusSlot(slot) || final) {
      this.pendingFocus = null
    }
  }

  // -------------------------------------------------------------------------------------------
  // Activation, selection

  private activate(entry: SchedulerEventEntry, event: Event, reason: SchedulerEventActionReason) {
    const { model } = this.getParams()
    if (model.disabled || entry.disabled || entry.event.disabled) {
      return
    }
    entry.onAction?.(createChangeEventDetails(reason, event))
  }

  private commitSelection(range: SchedulerRange, event: Event, reason: SchedulerValueChangeReason) {
    const { model, setValue } = this.getParams()
    if (!isSchedulerRangeAvailable(model, range)) {
      return
    }
    const details = createChangeEventDetails(reason, event)
    setValue(range, details)
    if (!details.isCanceled) {
      this.announceNow({ type: 'selected', range })
    }
  }

  handleClick(event: MouseEvent) {
    if (this.suppressClick) {
      this.suppressClick = false
      return
    }
    const part = this.findPart(getTarget(event))
    if (!part) {
      return
    }
    const grab = this.grab
    if (grab) {
      if (part.type === 'handle' && part.element === grab.element) {
        this.cancelGrab()
        return
      }
      const slot = this.getPlacementSlot(part)
      if (slot) {
        this.place(slot, event)
        return
      }
    }
    if (part.type === 'handle') {
      this.pickUp(part.element, part.entry, true)
      return
    }
    if (part.type === 'event' && !part.interactive) {
      this.activate(part.entry, event, REASONS.pointer)
    }
  }

  /** Keeps focus on a grabbed handle while a press places it (rows 52, 54). */
  handleMouseDown(event: MouseEvent) {
    if (this.grab && event.button === 0) {
      event.preventDefault()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Pointer gestures (rows 19, 53 to 56)

  handlePointerDown(event: PointerEvent) {
    this.suppressClick = false
    if (event.defaultPrevented || event.button !== 0 || this.gesture) {
      return
    }
    const part = this.findPart(getTarget(event))
    if (!part) {
      return
    }
    if (this.grab) {
      // A press during a grab places or cancels it on release; focus stays on the handle, so
      // the handle's blur is not a cancel (rows 52, 54).
      this.placing = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
      event.preventDefault()
      return
    }
    const { model } = this.getParams()
    if (model.disabled || model.view === 'agenda') {
      return
    }
    let kind: Gesture['kind']
    let schedulerEvent: SchedulerEvent | null = null
    let origin: string | null
    if (part.type === 'handle') {
      schedulerEvent = model.eventsById.get(part.entry.event.id) ?? part.entry.event
      if (!canMoveSchedulerEvent(model, schedulerEvent, this.getDisabledEvents())) {
        return
      }
      kind = part.entry.handle
      origin = this.slotOfSegment(part.entry.segment)
    } else if (part.type === 'event') {
      if (part.interactive || part.entry.inAgenda) {
        return
      }
      schedulerEvent = model.eventsById.get(part.entry.event.id) ?? part.entry.event
      if (
        !canMoveSchedulerEvent(model, schedulerEvent, this.getDisabledEvents()) ||
        part.entry.disabled
      ) {
        return
      }
      kind = 'move'
      origin = this.slotOfSegment(part.entry.segment)
    } else {
      if (part.interactive || model.readOnly) {
        return
      }
      kind = 'select'
      origin = part.slot
    }
    const originElement = origin ? this.slots.get(origin) : undefined
    if (!origin || !originElement) {
      return
    }
    const touch = isTouchLikePointerType(event.pointerType)
    const capture = part.element
    const scroll = findScrollContainer(originElement, 'block')
    const listeners = new AbortController()
    const gesture: Gesture = {
      pointerId: event.pointerId,
      kind,
      touch,
      needsHold: touch && part.type !== 'handle',
      held: false,
      started: false,
      canceled: false,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      rect: originElement.getBoundingClientRect(),
      origin,
      originElement,
      scroll,
      scrollTop: scroll?.scrollTop ?? 0,
      scrollLeft: scroll?.scrollLeft ?? 0,
      event: schedulerEvent,
      original: schedulerEvent ? getSchedulerEventRange(schedulerEvent) : null,
      range: null,
      capture,
      listeners,
    }
    this.gesture = gesture
    const doc = ownerDocument(capture)
    const { signal } = listeners
    doc.addEventListener('pointermove', this.handleGesturePointerMove, { signal })
    doc.addEventListener('pointerup', this.handleGesturePointerUp, { signal })
    doc.addEventListener('pointercancel', this.handleGesturePointerCancel, { signal })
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
      this.holdTimeout.start(this.getParams().longPressDelay, () => {
        if (this.gesture === gesture) {
          gesture.held = true
        }
      })
    }
  }

  private handleGesturePointerMove = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || event.pointerId !== gesture.pointerId || gesture.canceled) {
      return
    }
    gesture.lastX = event.clientX
    gesture.lastY = event.clientY
    const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY)
    if (gesture.needsHold && !gesture.held) {
      if (distance > SCHEDULER_HOLD_DISTANCE) {
        // The finger moved first: the gesture belongs to scrolling.
        this.endGesture(false)
      }
      return
    }
    if (!gesture.started) {
      if (distance < SCHEDULER_DRAG_THRESHOLD) {
        return
      }
      gesture.started = true
      this.scrollFrame.request(this.autoScroll)
    }
    this.updateGesture()
  }

  private autoScroll = () => {
    const gesture = this.gesture
    if (!gesture?.started || gesture.canceled) {
      return
    }
    const top = gesture.scroll?.scrollTop
    const left = gesture.scroll?.scrollLeft
    const point = { clientX: gesture.lastX, clientY: gesture.lastY }
    autoScrollOnDrag(gesture.originElement, point, 'block')
    autoScrollOnDrag(gesture.originElement, point, 'inline')
    if (
      gesture.scroll &&
      (gesture.scroll.scrollTop !== top || gesture.scroll.scrollLeft !== left)
    ) {
      this.updateGesture()
    }
    this.scrollFrame.request(this.autoScroll)
  }

  private updateGesture() {
    const gesture = this.gesture
    if (!gesture?.started || gesture.canceled) {
      return
    }
    const { model } = this.getParams()
    const scrollY = (gesture.scroll?.scrollTop ?? 0) - gesture.scrollTop
    const scrollX = (gesture.scroll?.scrollLeft ?? 0) - gesture.scrollLeft
    const dx = gesture.lastX - gesture.startX + scrollX
    const dy = gesture.lastY - gesture.startY + scrollY
    const width = gesture.rect.width || 1
    const height = gesture.rect.height || 1
    const horizontal = model.rtl ? -1 : 1
    let next: SchedulerRange | null
    if (gesture.kind === 'select') {
      const x = model.rtl
        ? gesture.rect.right - gesture.startX - dx
        : gesture.startX - gesture.rect.left + dx
      const y = gesture.startY - gesture.rect.top + dy
      const columns = Math.floor(x / width)
      const rows = Math.floor(y / height)
      const head = isSchedulerDateOnly(gesture.origin)
        ? offsetSchedulerSlot(model, gesture.origin, columns, model.timeGrid ? 0 : rows)
        : offsetSchedulerSlot(model, gesture.origin, 0, rows)
      next = extendSchedulerSelection(gesture.origin, head, model.slotDuration)
    } else {
      next = applySchedulerPointerDelta(
        model,
        gesture.original!,
        gesture.kind,
        (dx / width) * horizontal,
        dy / height,
      )
      if (!next) {
        next = gesture.range ?? gesture.original
      }
    }
    if (!isSameSchedulerRange(next, gesture.range)) {
      gesture.range = next
      this.emit()
    } else if (!gesture.range) {
      gesture.range = next
      this.emit()
    }
  }

  private handleGesturePointerUp = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || event.pointerId !== gesture.pointerId) {
      return
    }
    if (gesture.canceled) {
      this.endGesture(false)
      return
    }
    const { model } = this.getParams()
    if (gesture.started && gesture.range) {
      const range = gesture.range
      this.suppressClick = true
      this.endGesture(false)
      if (gesture.kind === 'select') {
        this.commitSelection(range, event, REASONS.drag)
        return
      }
      if (!isSchedulerRangeAvailable(model, range)) {
        this.announceNow({ type: 'unavailable' })
        return
      }
      this.commitEventChange(
        gesture.event!,
        gesture.kind,
        gesture.original!,
        range,
        REASONS.drag,
        event,
      )
      return
    }
    if (gesture.held) {
      // A long press without a drag does nothing, and its click is not an action (row 19).
      this.suppressClick = true
      this.endGesture(false)
      return
    }
    this.endGesture(false)
    if (gesture.kind === 'select') {
      this.commitSelection(
        getSchedulerDefaultSelection(model, gesture.origin),
        event,
        REASONS.pointer,
      )
    }
  }

  private handleGesturePointerCancel = (event: PointerEvent) => {
    if (this.gesture && event.pointerId === this.gesture.pointerId) {
      this.endGesture(true)
    }
  }

  private handleLostPointerCapture = (event: PointerEvent) => {
    if (this.gesture && event.pointerId === this.gesture.pointerId && this.gesture.started) {
      this.endGesture(true)
    }
  }

  private handleGestureKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.gesture?.started && !this.gesture.canceled) {
      event.preventDefault()
      event.stopPropagation()
      this.cancelGesture()
    }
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

  /** Escape during a gesture: restores and ignores the rest of the pointer's moves. */
  private cancelGesture() {
    const gesture = this.gesture
    if (!gesture) {
      return
    }
    gesture.canceled = true
    gesture.range = null
    this.suppressClick = true
    this.scrollFrame.cancel()
    this.emit()
  }

  private endGesture(canceled: boolean) {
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
    if (canceled && gesture.started) {
      this.suppressClick = true
    }
    if (gesture.started || gesture.range) {
      this.emit()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Status (row 67)

  private announceNow(announcement: SchedulerAnnouncement) {
    this.statusTimeout.clear()
    const { model } = this.getParams()
    this.status.announce(getSchedulerAnnouncement(announcement, model.labels, model.locale))
  }

  private announceLater(announcement: SchedulerAnnouncement) {
    const { model } = this.getParams()
    const text = getSchedulerAnnouncement(announcement, model.labels, model.locale)
    this.statusTimeout.start(SCHEDULER_STATUS_DELAY, () => {
      this.status.announce(text)
    })
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings (row 71)

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) {
      return
    }
    this.warned.add(key)
    warn(message)
  }

  private checkProps() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const { model } = this.getParams()
    const ids = new Set<string>()
    for (const event of model.events) {
      if (ids.has(event.id)) {
        this.warnOnce(
          'id',
          `Scheduler: two events have the id "${event.id}", so a move or a focus by id reaches ` +
            'only one of them. Give each event a unique `id`.',
        )
      }
      ids.add(event.id)
      const start = event.start
      const end = event.end
      if (end.length === start.length && end < start) {
        this.warnOnce(
          'end',
          `Scheduler: the event "${event.id}" has an \`end\` before its \`start\`, so it is ` +
            'drawn as a zero-length event. Swap the two values, or give it an `end` after its ' +
            '`start` (the `end` is exclusive).',
        )
      }
    }
    if (model.snapDuration > model.slotDuration) {
      this.warnOnce(
        'snap',
        `Scheduler: \`snapDuration\` (${model.snapDuration}) is larger than \`slotDuration\` ` +
          `(${model.slotDuration}), so a drag or an arrow key skips slots. Use a \`snapDuration\` ` +
          'of at most `slotDuration`.',
      )
    }
    if (model.timeGrid) {
      const duration = model.slotDuration
      if (60 % duration !== 0 && duration % 60 !== 0) {
        this.warnOnce(
          'slot',
          `Scheduler: \`slotDuration\` (${duration}) neither divides 60 nor is a multiple of it, ` +
            'so the rows do not line up with the hours. Use a divisor of 60 (5, 10, 15, 20, 30) ' +
            'or a multiple of 60.',
        )
      } else if ((model.slots.max - model.slots.min) % duration !== 0) {
        this.warnOnce(
          'window',
          `Scheduler: \`slotDuration\` (${duration}) does not divide the window from \`minTime\` ` +
            `to \`maxTime\` (${model.slots.max - model.slots.min} minutes), so the last row is ` +
            'longer than the window. Change `slotDuration`, `minTime` or `maxTime`.',
        )
      }
    }
    const grid = this.grid
    if (
      grid &&
      !this.snapshot.headingId &&
      !grid.hasAttribute('aria-label') &&
      !grid.hasAttribute('aria-labelledby')
    ) {
      this.warnOnce(
        'name',
        'Scheduler: the Grid has no name, so screen readers announce an unnamed grid. Render a ' +
          'Scheduler.Heading in Scheduler.Root, or give Scheduler.Grid an `aria-label`.',
      )
    }
  }
}

function hasModifier(event: KeyboardEvent) {
  return event.altKey || event.ctrlKey || event.metaKey
}

function formatMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** The nearest ancestor of `element` (the Grid included) that scrolls on an axis. */
function findScrollContainer(element: HTMLElement, axis: 'block' | 'inline'): HTMLElement | null {
  const doc = ownerDocument(element)
  const win = ownerWindow(element)
  let container = element.parentElement
  while (container && container !== doc.body && container !== doc.documentElement) {
    const style = win.getComputedStyle(container)
    const overflow = axis === 'inline' ? style.overflowX : style.overflowY
    if (/(auto|scroll)/.test(overflow)) {
      return container
    }
    container = container.parentElement
  }
  return null
}

/** The wall-clock date and time now in a time zone (the runtime's when missing). */
export function getNowDateTime(timeZone?: string | undefined): DateTimeString {
  let formatter: Intl.DateTimeFormat
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }
  try {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone })
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', options)
  }
  const parts = formatter.formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year').padStart(4, '0')}-${get('month')}-${get('day')}T${hour}:${get('minute')}` as DateTimeString
}

/** Warns, in development, that a Scheduler part is outside `Scheduler.Root`. */
export function warnSchedulerPartOutsideRoot(part: string) {
  if (process.env.NODE_ENV !== 'production') {
    warn(
      `Scheduler: Scheduler.${part} is rendered outside Scheduler.Root, so it has no model to ` +
        `render from. Render Scheduler.${part} inside Scheduler.Root.`,
    )
  }
}
