import {
  BASE_UI_SWIPE_IGNORE_ATTRIBUTE,
  LEGACY_SWIPE_IGNORE_ATTRIBUTE,
  REASONS,
  SWIPE_ACTIONS_DEFAULTS,
  SWIPE_ACTIONS_OFFSET,
  SWIPE_ACTIONS_PROGRESS,
  SWIPE_ACTIONS_REASONS,
  SWIPE_ACTIONS_SIDES,
  SWIPE_ACTIONS_SIZE,
  getSwipeActionsDrag,
  getSwipeActionsRelease,
  getSwipeActionsRest,
  getSwipeActionsWarnings,
  getSwipeAxisLock,
  getSwipeReleaseVelocity,
  getValidTimeStamp,
  hasPrimaryMouseButton,
  isSwipeActionsEdgeTouch,
  recordDragSample,
} from '@hamur/ui-core'
import type {
  SwipeActionsActionState,
  SwipeActionsActionsState,
  SwipeActionsMetrics,
  SwipeActionsOpenSide,
  SwipeActionsOpenSideChangeReason,
  SwipeActionsPosition,
  SwipeActionsRootState,
  SwipeActionsSide,
  SwipeActionsTriggerState,
  SwipeDragSample,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeInit,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { createAnimationsFinished } from './popups/animations'
import { getTabbableNearElement, isFocusable, isTabbable, tabbable } from './popups/tabbable'
import { Timeout } from './popups/timeout'
import { findScrollableAncestor } from './scrollable'
import { getComposedParent } from './surface-press'
import { clearSelectionWithin, shouldIgnoreSwipeForTextSelection } from './swipe-selection'
import { focusWithTabIndex, isFocused } from './temporary-focus'

/** What `actionsRef` holds while the Root is mounted. */
export interface SwipeActionsRootActions {
  /** Uncovers the Actions of `side`, the end by default. */
  open(side?: SwipeActionsSide): void
  close(): void
}

const swipeActionsOptions = /* @__PURE__ */ defineOptions({
  openSide: {
    .../* @__PURE__ */ opt.value<SwipeActionsOpenSide, SwipeActionsOpenSideChangeReason>({
      controlled: true,
      default: SWIPE_ACTIONS_DEFAULTS.openSide,
      reasons: SWIPE_ACTIONS_REASONS,
      doc: 'The side whose Actions are uncovered, `null` while the row is closed.',
    }),
    parse: (text: string | null) => (text === 'start' || text === 'end' ? text : null),
  },
  onOpenSideChangeComplete: /* @__PURE__ */ opt.callback<(openSide: SwipeActionsOpenSide) => void>({
    doc: 'Event handler called after the Content has settled at a changed `openSide`.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: SWIPE_ACTIONS_DEFAULTS.disabled,
    doc: 'Whether the component should ignore user interaction: no swipe, and the Trigger and the\nActions are disabled.',
  }),
  fullSwipeThreshold: /* @__PURE__ */ opt.number({
    default: SWIPE_ACTIONS_DEFAULTS.fullSwipeThreshold,
    doc: "The fraction of the Root's width a swipe covers before its release runs the `fullSwipe` Action.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: SwipeActionsRootActions | null }>({
    doc: 'A ref to imperative actions: `open(side)` and `close()`.',
  }),
})

export type SwipeActionsOptions = ResolvedOptions<typeof swipeActionsOptions>

export interface SwipeActionsView {
  readonly openSide: SwipeActionsOpenSide
  readonly swiping: boolean
  readonly fullSwipeSide: SwipeActionsOpenSide
  /** The `key` of the Action a release runs. */
  readonly fullSwipeKey: string | undefined
  /** The ids of the bound Actions boxes, for the Trigger's `aria-controls`. */
  readonly ids: Readonly<Partial<Record<SwipeActionsSide, string>>>
}

export interface SwipeActionsApi {
  readonly actions: SwipeActionsRootActions
  /** The Root's element (its `bind`): the CSS variables, the dismissals, `actionsRef`. */
  attachRoot(element: HTMLElement): () => void
  attachContent(element: HTMLElement): () => void
  /** The box of one side's Actions, measured while it is bound. */
  attachActions(element: HTMLElement, part: PartContext): () => void
  attachAction(element: HTMLElement, part: PartContext): () => void
  attachTrigger(element: HTMLElement, part: PartContext): () => void
  rootKeyDown(event: KeyboardEvent): void
  rootFocusOut(event: FocusEvent): void
  contentPointerDown(event: PointerEvent, element: HTMLElement): void
  contentFocusIn(event: FocusEvent): void
  actionsFocusIn(event: FocusEvent, part: PartContext): void
  actionPress(event: Event, part: PartContext): void
  triggerPress(event: Event, part: PartContext): void
}

interface Press {
  readonly pointerId: number
  readonly pointerType: string
  readonly startX: number
  readonly startY: number
  readonly startTime: number | null
  readonly openSide: SwipeActionsOpenSide
  /** `none` once the press can no longer become a swipe. */
  swipe: 'none' | 'waiting' | 'claimed'
  deltaX: number
  metrics: Omit<SwipeActionsMetrics, 'fullSwipe'> | null
  /** Whether a full swipe can run: not once another pointer is down. */
  canRun: boolean
  /** The Action a release runs. */
  armed: HTMLElement | null
  readonly drag: {
    lastSample: SwipeDragSample | null
    hasStationarySample: boolean
    velocity: { x: number; y: number }
  }
  stop(): void
}

const on = (flag: unknown) => (flag ? '' : undefined)

/** What keeps a press inside the Content from starting a swipe. */
const NO_SWIPE =
  `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}]:not([${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}="y"]),` +
  `[${LEGACY_SWIPE_IGNORE_ATTRIBUTE}],input,textarea,select,` +
  '[contenteditable]:not([contenteditable="false"])'
/** A control whose popup is open. */
const OPEN_POPUP = '[data-popup-open],[aria-haspopup][aria-expanded="true"]'
const ROW = 'li,[role="listitem"],[role="row"],[role="gridcell"]'

/** The ms after a press ends in which its click arrives. */
const CLICK_DELAY = 300

/** A part's `side`; the props a binding sees are the renderer's, without the slot's default. */
const sideOf = (props: object): SwipeActionsSide =>
  (props as { side?: SwipeActionsSide }).side ?? SWIPE_ACTIONS_DEFAULTS.side

const isRtl = (element: Element) =>
  ownerWindow(element).getComputedStyle(element).direction === 'rtl'

function matchesWithin(target: Element | null, container: Element, selector: string) {
  for (let node = target; node && node !== container; node = getComposedParent(node)) {
    if (node.matches(selector)) return true
  }
  return false
}

const isNamed = (element: Element): boolean =>
  ['aria-label', 'title', 'alt'].some((name) => element.getAttribute(name)?.trim()) ||
  Boolean(
    element
      .getAttribute('aria-labelledby')
      ?.split(/\s+/)
      .some((id) => (element.getRootNode() as Document).getElementById?.(id)?.textContent?.trim()),
  ) ||
  Array.from(element.childNodes).some((child) =>
    child.nodeType === 1
      ? !(child as Element).matches('[hidden],[aria-hidden="true"]') && isNamed(child as Element)
      : child.nodeType === 3 && Boolean(child.textContent?.trim()),
  )

let generatedIds = 0

/** Closes an open row for a press, focus or an opening row at `target`, unless that is inside it. */
type Dismiss = (
  target: Element | null,
  reason: SwipeActionsOpenSideChangeReason,
  event?: Event,
) => void

const openRows = new Set<Dismiss>()

function createSwipeActionsRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: ChangeInit<string, unknown>): boolean
  onCommit(fn: () => void): () => void
}): SwipeActionsApi & { stop(): void } {
  const { instance } = context
  const state = context.state as SwipeActionsView
  const options = context.options as SwipeActionsOptions
  let root: HTMLElement | null = null
  let content: HTMLElement | null = null
  const boxes = new Map<HTMLElement, PartContext>()
  const actionParts = new Map<HTMLElement, PartContext>()
  const triggers = new Map<HTMLElement, PartContext>()
  let shown = state.openSide
  let press: Press | null = null
  /** What the click that ends the last press on the Content does instead of its own work. */
  let click: 'none' | 'close' | null = null
  /** The side whose first Action gets the focus once it is open. */
  let focusSide: SwipeActionsOpenSide = null
  let stopOutside: (() => void) | undefined
  let abort: AbortController | undefined
  const clickTimer = new Timeout()
  const focusTimer = new Timeout()
  const coveredTimer = new Timeout()
  const checks = new Timeout()
  const settled = createAnimationsFinished({ getElement: () => content })

  const change = (
    side: SwipeActionsOpenSide,
    reason: SwipeActionsOpenSideChangeReason,
    event?: Event,
    trigger?: Element,
  ) => {
    if (side === state.openSide) return false
    if (side !== null) {
      // Before this row's own change: an app that holds one open row for the list hears it last.
      let left: SwipeActionsOpenSideChangeReason = REASONS.outsidePress
      if (reason === REASONS.focusIn) left = REASONS.focusOut
      if (reason === REASONS.imperativeAction) left = reason
      for (const dismissRow of openRows) dismissRow(root, left, event)
    }
    return context.change('openSide', side, { reason, event, trigger })
  }

  const boxOf = (side: SwipeActionsOpenSide) => {
    for (const [element, part] of boxes) if (sideOf(part.props) === side) return element
    return null
  }

  const measure = (element: HTMLElement): NonNullable<Press['metrics']> => ({
    sizes: { start: boxOf('start')?.offsetWidth ?? 0, end: boxOf('end')?.offsetWidth ?? 0 },
    width: element.offsetWidth,
    fullSwipeThreshold: options.fullSwipeThreshold,
    rtl: isRtl(element),
  })

  const fullSwipeOf = (side: SwipeActionsOpenSide) => {
    const box = options.disabled ? null : boxOf(side)
    for (const [element, { props }] of actionParts) {
      if (props.fullSwipe && !props.disabled && contains(box, element)) return element
    }
    return null
  }

  const write = ({ offset, size, progress }: SwipeActionsPosition) => {
    if (!root) return
    const { style } = root
    const put = (name: string, value: string) => {
      if (style.getPropertyValue(name) !== value) style.setProperty(name, value)
    }
    put(SWIPE_ACTIONS_OFFSET, `${offset}px`)
    // Kept while closed: the Actions keep their size as the Content covers them again.
    if (size > 0) put(SWIPE_ACTIONS_SIZE, `${size}px`)
    put(SWIPE_ACTIONS_PROGRESS, String(progress))
  }

  const rest = () => {
    if (!root || press?.swipe === 'claimed') return
    const { openSide } = state
    write(
      getSwipeActionsRest(
        openSide,
        // Nothing is measured for a closed row: a list has many.
        openSide === null ? { sizes: { start: 0, end: 0 }, rtl: false } : measure(root),
      ),
    )
  }

  const setSwipe = (swiping: boolean, side: SwipeActionsOpenSide, action: HTMLElement | null) => {
    const key = action ? actionParts.get(action)!.props.key : undefined
    if (state.swiping === swiping && state.fullSwipeSide === side && state.fullSwipeKey === key) {
      return
    }
    instance.batch(() => {
      context.set('swiping', swiping)
      context.set('fullSwipeSide', side)
      context.set('fullSwipeKey', key)
    })
  }

  /** What the claimed swipe amounts to, with the Actions as they are now. */
  const dragOf = ({ metrics, openSide, deltaX, canRun }: Press) => ({
    ...metrics!,
    fullSwipe: {
      start: canRun && fullSwipeOf('start') !== null,
      end: canRun && fullSwipeOf('end') !== null,
    },
    openSide,
    delta: deltaX,
  })

  const follow = (current: Press) => {
    const drag = getSwipeActionsDrag(dragOf(current))
    current.armed = fullSwipeOf(drag.fullSwipeSide)
    setSwipe(true, drag.fullSwipeSide, current.armed)
    write(drag)
  }

  const endPress = () => {
    const ended = press
    press = null
    ended?.stop()
    if (ended?.swipe === 'claimed') setSwipe(false, null, null)
    return ended
  }

  const triggerAt = (target: Element | null) =>
    Array.from(triggers).find(([trigger]) => contains(trigger, target))?.[1]

  /** Whether a popup opened from the row is open: a press or focus in it is not outside. */
  const hasOpenPopup = () =>
    Array.from(root?.querySelectorAll(OPEN_POPUP) ?? []).some(
      (each) => !triggers.has(each as never),
    )

  /** The box of the focused Action that the Content covers. */
  const coveredBox = () => {
    const active = root && activeElement(ownerDocument(root))
    const [box, part] = Array.from(boxes).find(([each]) => contains(each, active)) ?? []
    return part && sideOf(part.props) !== state.openSide ? box : undefined
  }

  /** Moves focus from a covered Action to a Trigger, first one of `side`, or to the row. */
  const leaveActions = (side: SwipeActionsOpenSide) => {
    if (!root) return
    const isOwn = ([, { props }]: [HTMLElement, PartContext]) => sideOf(props) === side
    const all = Array.from(triggers)
    for (const [trigger] of [...all.filter(isOwn), ...all.filter((each) => !isOwn(each))]) {
      if (!isFocusable(trigger)) continue
      trigger.focus({ preventScroll: true })
      if (isFocused(trigger)) return
    }
    for (let node: Element | null = root; node; node = getComposedParent(node)) {
      if ((node === root || node.matches(ROW)) && isFocusable(node)) {
        ;(node as HTMLElement).focus({ preventScroll: true })
        return
      }
    }
    focusWithTabIndex(root)
  }

  const dismiss: Dismiss = (target, reason, event) => {
    if (state.openSide === null || contains(root, target) || hasOpenPopup()) return
    if (ownerDocument(root) === ownerDocument(target)) change(null, reason, event)
  }

  const outsidePress = (event: PointerEvent) => {
    if (event.button === 0) {
      dismiss(getTarget(event) as Element | null, REASONS.outsidePress, event)
    }
  }

  const syncOutside = () => {
    stopOutside?.()
    stopOutside = undefined
    openRows.delete(dismiss)
    if (root && state.openSide !== null) {
      openRows.add(dismiss)
      stopOutside = addEventListener(ownerDocument(root), 'pointerdown', outsidePress, true)
    }
  }

  const show = (side: SwipeActionsOpenSide) => {
    const before = shown
    shown = side
    if (endPress()?.swipe === 'claimed') click = 'none'
    rest()
    syncOutside()
    abort?.abort()
    abort = new AbortController()
    settled.run(() => options.onOpenSideChangeComplete?.(side), abort.signal)
    const isCovered = coveredBox() !== undefined
    const wantsFocus = focusSide === side || isCovered
    focusSide = null
    const box = boxOf(side)
    if (wantsFocus && box)
      (tabbable(box)[0] as HTMLElement | undefined)?.focus({ preventScroll: true })
    else if (isCovered) leaveActions(before)
  }

  const claim = (current: Press) => {
    if (!root || !content) return
    current.swipe = 'claimed'
    current.metrics = measure(root)
    clearSelectionWithin(content)
    try {
      content.setPointerCapture(current.pointerId)
    } catch {
      // A synthetic pointer has no capture.
    }
  }

  const track = (current: Press, event: PointerEvent) => {
    current.deltaX = event.clientX - current.startX
    recordDragSample(current.drag, { x: current.deltaX, y: 0 }, getValidTimeStamp(event.timeStamp))
  }

  const pointerMove = (event: PointerEvent) => {
    const current = press
    if (!current || event.pointerId !== current.pointerId) return
    if (current.pointerType === 'mouse' && !hasPrimaryMouseButton(event.buttons)) {
      cancelPress()
      return
    }
    if (current.swipe === 'none') return
    track(current, event)
    if (current.swipe === 'waiting') {
      const axis = getSwipeAxisLock(current.deltaX, event.clientY - current.startY)
      if (axis === 'across') current.swipe = 'none'
      if (axis !== 'along') return
      claim(current)
    }
    if (current.metrics) follow(current)
  }

  const cancelPress = () => {
    click = null
    if (endPress()?.swipe === 'claimed') rest()
  }

  const pointerUp = (event: PointerEvent) => {
    const current = press
    if (!current || event.pointerId !== current.pointerId) return
    clickTimer.start(CLICK_DELAY, () => (click = null))
    if (current.swipe !== 'claimed' || !current.metrics) {
      endPress()
      return
    }
    click = 'none'
    track(current, event)
    const offset = { x: current.deltaX, y: 0 }
    const { releaseVelocityX } = getSwipeReleaseVelocity({
      startTime: current.startTime,
      endTime: getValidTimeStamp(event.timeStamp),
      deltaX: current.deltaX,
      deltaY: 0,
      dragOffset: offset,
      lastSample: current.drag.lastSample,
      lastVelocity: current.drag.velocity,
    })
    const { armed } = current
    // Only the Action the row showed as armed runs.
    current.canRun = armed !== null && armed === fullSwipeOf(state.fullSwipeSide)
    const release = getSwipeActionsRelease({ ...dragOf(current), velocity: releaseVelocityX })
    instance.batch(() => {
      endPress()
      change(release.openSide, REASONS.swipe, event)
    })
    rest()
    if (release.fullSwipeSide) armed?.click()
  }

  /** The first listener of the click that ends a swipe, or a press on the Content of an open row. */
  const takeClick = (event: MouseEvent) => {
    // One made by a key, assistive technology or `click()` belongs to no press.
    if (!click || event.detail === 0) return
    const closes = click === 'close'
    click = null
    event.preventDefault()
    event.stopImmediatePropagation()
    if (closes) change(null, REASONS.outsidePress, event)
  }

  const takeDrag = (event: DragEvent) => {
    const target = getTarget(event) as Element | null
    const isNative = target?.nodeType === 1 && target.getAttribute('draggable') !== 'true'
    if (press && press.swipe !== 'none' && isNative && target.matches('a,img'))
      event.preventDefault()
  }

  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(0, () => {
      const elements = Array.from(actionParts)
      const fullSwipes = { start: 0, end: 0 }
      for (const side of SWIPE_ACTIONS_SIDES) {
        const box = boxOf(side)
        fullSwipes[side] = elements.filter(
          ([element, { props }]) => props.fullSwipe && contains(box, element),
        ).length
      }
      const named = elements.map(([element]) => isNamed(element))
      for (const message of getSwipeActionsWarnings({ named, fullSwipes })) warn(message)
    })
  }

  const actions: SwipeActionsRootActions = {
    open: (side = SWIPE_ACTIONS_DEFAULTS.side) => {
      change(side, REASONS.imperativeAction)
    },
    close: () => {
      change(null, REASONS.imperativeAction)
    },
  }

  const stop = () => {
    endPress()
    click = null
    focusSide = null
    for (const timer of [clickTimer, focusTimer, coveredTimer, checks]) timer.clear()
    stopOutside?.()
    stopOutside = undefined
    openRows.delete(dismiss)
    abort?.abort()
    settled.cancel()
  }

  return {
    actions,
    stop,
    attachRoot(element) {
      root = element
      shown = state.openSide
      rest()
      syncOutside()
      let ref = options.actionsRef
      if (ref) ref.current = actions
      const stops = [
        instance.watch((tracker) => {
          const view = instance.view(tracker)
          if ((view.options as SwipeActionsOptions).disabled && press) cancelPress()
          const next = (view.state as unknown as SwipeActionsView).openSide
          if (next !== shown) show(next)
        }),
        instance.watch((tracker) => {
          const next = (instance.view(tracker).options as SwipeActionsOptions).actionsRef
          if (next === ref) return
          if (ref) ref.current = null
          ref = next
          if (ref) ref.current = actions
        }),
        // A renderer that rewrites the `style` attribute takes the variables with it.
        context.onCommit(rest),
      ]
      return () => {
        for (const each of stops) each()
        stop()
        if (ref) ref.current = null
        if (root === element) root = null
      }
    },
    attachContent(element) {
      content = element
      const stops = [
        addEventListener(element, 'click', takeClick, true),
        addEventListener(element, 'dragstart', takeDrag),
        addEventListener(element, 'selectstart', (event) => {
          if (press?.swipe === 'claimed') event.preventDefault()
        }),
      ]
      return () => {
        for (const each of stops) each()
        cancelPress()
        if (content === element) content = null
      }
    },
    attachActions(element, part) {
      boxes.set(element, part)
      let side: SwipeActionsSide | undefined
      const sync = () => {
        if (!element.id) {
          // The adapter's key, so a hydrated row and a client render name the box alike.
          const key = String(part.props.key ?? `swipe-actions-${(generatedIds += 1)}`)
          element.id = key.startsWith('base-ui-') ? key : `base-ui-${key}`
        }
        const next = sideOf(part.props)
        if (side !== undefined && side !== next && state.ids[side] === element.id) {
          context.set('ids', { ...state.ids, [side]: undefined })
        }
        side = next
        if (state.ids[side] !== element.id) {
          context.set('ids', { ...state.ids, [side]: element.id })
        }
        rest()
      }
      sync()
      const stopProps = part.watchProps?.(sync)
      const Observer = (ownerWindow(element) as typeof globalThis).ResizeObserver
      const observer = Observer && new Observer(rest)
      observer?.observe(element)
      return () => {
        stopProps?.()
        observer?.disconnect()
        boxes.delete(element)
        if (side && state.ids[side] === element.id) {
          context.set('ids', { ...state.ids, [side]: undefined })
        }
      }
    },
    attachAction(element, part) {
      actionParts.set(element, part)
      check()
      return () => {
        actionParts.delete(element)
      }
    },
    attachTrigger(element, part) {
      triggers.set(element, part)
      return () => {
        triggers.delete(element)
      }
    },
    rootKeyDown(event) {
      if (
        event.key !== 'Escape' ||
        state.openSide === null ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        hasOpenPopup()
      ) {
        return
      }
      if (!change(null, REASONS.escapeKey, event)) return
      event.preventDefault()
      event.stopPropagation()
    },
    rootFocusOut(event) {
      const next = event.relatedTarget as Element | null
      // Without one the window lost the focus, or a press outside took it.
      if (next) dismiss(next, REASONS.focusOut, event)
    },
    contentPointerDown(event, element) {
      if (press) {
        if (event.pointerId !== press.pointerId) return
        // The release of the last press never came.
        cancelPress()
      }
      click = null
      clickTimer.clear()
      if (event.button !== 0) return
      const target = getTarget(event) as Element | null
      if (state.openSide !== null && !triggerAt(target)) click = 'close'
      const doc = ownerDocument(element)
      const isTouch = event.pointerType === 'touch'
      const canSwipe =
        !options.disabled &&
        !event.defaultPrevented &&
        event.isPrimary !== false &&
        !(isTouch && isSwipeActionsEdgeTouch(event.clientX, ownerWindow(element).innerWidth)) &&
        !matchesWithin(target, element, NO_SWIPE) &&
        !findScrollableAncestor(target, element, 'horizontal') &&
        !shouldIgnoreSwipeForTextSelection(doc, element)
      const stops = [
        addEventListener(
          doc,
          'pointerdown',
          (other) => {
            if (!press || other.pointerId === press.pointerId) return
            press.canRun = false
            if (press.metrics) follow(press)
          },
          true,
        ),
        addEventListener(doc, 'pointermove', pointerMove, true),
        addEventListener(doc, 'pointerup', pointerUp, true),
        addEventListener(
          doc,
          'pointercancel',
          (canceled) => {
            if (canceled.pointerId === event.pointerId) cancelPress()
          },
          true,
        ),
      ]
      const startTime = getValidTimeStamp(event.timeStamp)
      press = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        startTime,
        openSide: state.openSide,
        swipe: canSwipe ? 'waiting' : 'none',
        deltaX: 0,
        metrics: null,
        canRun: true,
        armed: null,
        drag: { lastSample: null, hasStationarySample: false, velocity: { x: 0, y: 0 } },
        stop: () => {
          for (const each of stops) each()
        },
      }
      recordDragSample(press.drag, { x: 0, y: 0 }, startTime)
    },
    contentFocusIn(event) {
      if (state.openSide === null || press || click) return
      // A Trigger of the other side may have moved out of the Root with the Content.
      const trigger = triggerAt(getTarget(event) as Element | null)
      if (!trigger || sideOf(trigger.props) !== state.openSide) {
        change(null, REASONS.focusOut, event)
      }
    },
    actionsFocusIn(event, { el: box, props }) {
      const side = sideOf(props)
      if (state.openSide === side) return
      const target = getTarget(event) as HTMLElement
      const from = event.relatedTarget as Element | null
      change(side, REASONS.focusIn, event)
      // An app that keeps its own `openSide` may not open the row.
      coveredTimer.start(0, () => {
        if (coveredBox() !== box) return
        // Never back where a Tab came from, which would trap it there.
        const isTab = from && isTabbable(target)
        const direction = from && from.compareDocumentPosition(target) & 4 ? 1 : -1
        if (isTab) getTabbableNearElement(target, direction, box)?.focus()
        else leaveActions(side)
      })
    },
    actionPress(event, { el, props }) {
      if (options.disabled || props.disabled) return
      if (props.closeOnClick ?? SWIPE_ACTIONS_DEFAULTS.closeOnClick) {
        change(null, REASONS.itemPress, event, el)
      }
    },
    triggerPress(event, { el, props }) {
      if (options.disabled || props.disabled) return
      const side = sideOf(props)
      if (state.openSide === side) {
        change(null, REASONS.triggerPress, event, el)
        return
      }
      focusSide = side
      // An app that keeps its own `openSide` may not open the row.
      focusTimer.start(0, () => (focusSide = null))
      if (!change(side, REASONS.triggerPress, event, el)) focusSide = null
    },
  }
}

type SwipeActionsRuntime = ReturnType<typeof createSwipeActionsRuntime>

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: the parts stay.
const runtimes = new WeakMap<AnyInstance, SwipeActionsRuntime>()

const rootState = (
  state: SwipeActionsView,
  options: SwipeActionsOptions,
): SwipeActionsRootState => ({
  openSide: state.openSide,
  swiping: state.swiping,
  fullSwipeSide: state.fullSwipeSide,
  disabled: options.disabled,
})

const rootAttrs = {
  'data-open': (state: SwipeActionsView) => state.openSide ?? undefined,
  'data-swiping': (state: SwipeActionsView) => on(state.swiping),
  'data-full-swipe': (state: SwipeActionsView) => state.fullSwipeSide ?? undefined,
  'data-disabled': (_: unknown, options: SwipeActionsOptions) => on(options.disabled),
}

interface ButtonProps {
  nativeButton?: boolean | undefined
  disabled?: boolean | undefined
}

const isDisabled = (_: unknown, options: SwipeActionsOptions, props: ButtonProps) =>
  options.disabled || Boolean(props.disabled)

const button = (slot: 'action' | 'trigger') =>
  pressable({
    slot,
    disabled: isDisabled,
    native: (_: unknown, props: ButtonProps) => props.nativeButton ?? true,
  })

const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })
const sideProp = (doc: string) =>
  /* @__PURE__ */ opt.enum(['start', 'end'] as const, { default: SWIPE_ACTIONS_DEFAULTS.side, doc })
const buttonProps = () => ({
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the button should ignore user interaction.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  }),
})

const isActionArmed = (state: SwipeActionsView, props: { key?: string | undefined }) =>
  state.fullSwipeSide !== null && state.fullSwipeKey === props.key

/**
 * SwipeActions as a primitive: one row whose Content moves sideways over the Actions of its two
 * logical sides. While bound, the Root writes the position to `--swipe-actions-offset`,
 * `--swipe-actions-size` and `--swipe-actions-progress`; the CSS moves the Content. A press on the
 * Content becomes a swipe once it leads sideways, and the click that ends it is taken. The Actions
 * stay buttons in the accessibility tree while covered: focus in one opens its side, and closing
 * moves focus off it. A full swipe clicks its Action.
 */
export const swipeActionsPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'swipe-actions',
  options: swipeActionsOptions,
  uses: [/* @__PURE__ */ button('action'), /* @__PURE__ */ button('trigger')],
  state: () => ({
    swiping: false,
    fullSwipeSide: null as SwipeActionsOpenSide,
    fullSwipeKey: undefined as string | undefined,
    ids: {} as Partial<Record<SwipeActionsSide, string>>,
  }),
  api: (context): SwipeActionsApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createSwipeActionsRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    context.own(runtime.stop)
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      attrs: rootAttrs,
      on: {
        keydown: (event, { api }) => api.rootKeyDown(event),
        focusout: (event, { api }) => api.rootFocusOut(event),
      },
      bind: (el, { api }) => api.attachRoot(el as HTMLElement),
      state: rootState,
    }),
    content: slot({
      attrs: {
        ...rootAttrs,
        // A swipe surface around the list (a Drawer) leaves sideways drags to the row.
        [BASE_UI_SWIPE_IGNORE_ATTRIBUTE]: 'x',
        style: (_, options) => (options.disabled ? undefined : 'touch-action:pan-y pinch-zoom'),
      },
      on: {
        pointerdown: (event, { api, el }) => api.contentPointerDown(event, el as HTMLElement),
        focusin: (event, { api }) => api.contentFocusIn(event),
      },
      bind: (el, { api }) => api.attachContent(el as HTMLElement),
      state: rootState,
    }),
    actions: slot({
      props: { key: keyProp(), side: sideProp('The side of the Content the Actions are on.') },
      attrs: {
        'data-side': (_, __, props) => props.side,
        'data-open': (state, _, props) => on(state.openSide === props.side),
        'data-full-swipe': (state, _, props) => on(state.fullSwipeSide === props.side),
      },
      on: { focusin: (event, part) => part.api.actionsFocusIn(event, part) },
      bind: (el, part) => part.api.attachActions(el as HTMLElement, part),
      state: (state, _, props): SwipeActionsActionsState => ({
        side: props.side,
        open: state.openSide === props.side,
        fullSwipe: state.fullSwipeSide === props.side,
      }),
    }),
    action: slot({
      props: {
        key: keyProp(),
        ...buttonProps(),
        fullSwipe: /* @__PURE__ */ opt.boolean({
          default: SWIPE_ACTIONS_DEFAULTS.fullSwipe,
          doc: 'Whether a full swipe toward the Content clicks the action when it is released. One per side.',
        }),
        closeOnClick: /* @__PURE__ */ opt.boolean({
          default: SWIPE_ACTIONS_DEFAULTS.closeOnClick,
          doc: 'Whether the row closes when the action is clicked.',
        }),
      },
      attrs: {
        'data-disabled': (state, options, props) => on(isDisabled(state, options, props)),
        'data-full-swipe': (state, _, props) => on(isActionArmed(state, props)),
      },
      press: (part, event) => part.api.actionPress(event, part),
      bind: (el, part) => part.api.attachAction(el as HTMLElement, part),
      state: (state, options, props): SwipeActionsActionState => ({
        disabled: isDisabled(state, options, props),
        fullSwipe: isActionArmed(state, props),
      }),
    }),
    trigger: slot({
      props: {
        key: keyProp(),
        ...buttonProps(),
        side: sideProp('The side the Trigger opens.'),
      },
      attrs: {
        'aria-expanded': (state, _, props) => String(state.openSide === props.side),
        // Once the Actions are bound: a server cannot tell whether the side has any.
        'aria-controls': (state, _, props) => state.ids[props.side],
        'data-open': (state, _, props) => on(state.openSide === props.side),
        'data-disabled': (state, options, props) => on(isDisabled(state, options, props)),
      },
      press: (part, event) => part.api.triggerPress(event, part),
      bind: (el, part) => part.api.attachTrigger(el as HTMLElement, part),
      state: (state, options, props): SwipeActionsTriggerState => ({
        side: props.side,
        open: state.openSide === props.side,
        disabled: isDisabled(state, options, props),
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const swipeActionsTags = {
  root: 'div',
  content: 'div',
  actions: 'div',
  action: 'button',
  trigger: 'button',
} as const

const ROW_ATTRIBUTES = {
  'data-open': 'The open side, `start` or `end`, while the row is open.',
  'data-swiping': 'Present while a swipe moves the Content.',
  'data-full-swipe': 'The side whose `fullSwipe` Action runs if the swipe is released now.',
  'data-disabled': 'Present when the component is disabled.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const swipeActionsDocs = {
  component: 'SwipeActions',
  source: 'packages/ui-dom/src/swipe-actions.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'SwipeActionsRoot',
      description:
        'One row: clips the Content and the Actions under it, and holds which side is open.\nRenders a `<div>` element.',
      options: true,
      props: {
        defaultOpenSide: {
          description:
            'The side whose Actions are uncovered at first.\n\nTo render a controlled row, use the `openSide` prop instead.',
        },
        onOpenSideChange: {
          type: '((openSide: SwipeActionsOpenSide, eventDetails: SwipeActionsRootChangeEventDetails) => void)',
          description: 'Event handler called when a side is uncovered or the row closes.',
        },
        actionsRef: { type: 'React.RefObject<SwipeActionsRootActions | null>' },
      },
      attributes: ROW_ATTRIBUTES,
      cssVariables: {
        [SWIPE_ACTIONS_OFFSET]: {
          description:
            'How far the Content is moved, positive to the right. Move it with\n`translate: var(--swipe-actions-offset, 0) 0`.',
          type: 'length',
        },
        [SWIPE_ACTIONS_SIZE]: {
          description: 'The width of the side that shows, kept while the row closes.',
          type: 'length',
        },
        [SWIPE_ACTIONS_PROGRESS]: {
          description: 'The offset over that width: 1 while open, above 1 when pulled further.',
          type: 'number',
        },
      },
    },
    Content: {
      slot: 'content',
      export: 'SwipeActionsContent',
      description:
        'The surface that slides over the Actions and takes the swipe. Give it a background.\nRenders a `<div>` element.',
      attributes: {
        ...ROW_ATTRIBUTES,
        [BASE_UI_SWIPE_IGNORE_ATTRIBUTE]:
          'Always `x`: a swipe surface around the row, such as a Drawer, leaves sideways drags to it.',
      },
    },
    Actions: {
      slot: 'actions',
      export: 'SwipeActionsActions',
      description:
        'The box of the actions on one side, under the Content. Its width is how far the row opens.\nRenders a `<div>` element.',
      attributes: {
        'data-side': 'The side the Actions are on.',
        'data-open': 'Present while this side is open.',
        'data-full-swipe': 'Present while a release runs the `fullSwipe` Action of this side.',
      },
    },
    Action: {
      slot: 'action',
      export: 'SwipeActionsAction',
      description:
        'One action of the row. Focus in it opens its side.\nRenders a `<button>` element.',
      attributes: {
        'data-disabled': 'Present when the action or the row is disabled.',
        'data-full-swipe': 'Present while a release runs this action.',
      },
      accepted: ['disabled'],
      omit: ['disabled'],
    },
    Trigger: {
      slot: 'trigger',
      export: 'SwipeActionsTrigger',
      description:
        'The visible button that opens a side and moves focus to its first Action, for everyone who\ndoes not swipe. Name it with the row. Place it inside the Content.\nRenders a `<button>` element.',
      attributes: {
        'data-open': 'Present while its side is open.',
        'data-disabled': 'Present when the Trigger or the row is disabled.',
      },
      accepted: ['disabled'],
      omit: ['disabled'],
    },
  },
}

export const swipeActionsSamples = {
  openSide: [null, 'start', 'end'],
}

export const swipeActionsTree: PartTree = {
  component: 'SwipeActions',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Actions',
        props: { side: 'start' },
        children: [{ part: 'Action', children: ['Pin'] }],
      },
      {
        part: 'Content',
        children: [
          'Report.pdf',
          {
            part: 'Trigger',
            props: { 'aria-label': 'More actions for Report.pdf' },
            children: ['More'],
          },
        ],
      },
      {
        part: 'Actions',
        props: { side: 'end' },
        children: [
          { part: 'Action', children: ['Archive'] },
          { part: 'Action', props: { fullSwipe: true }, children: ['Delete'] },
        ],
      },
    ],
  },
}
