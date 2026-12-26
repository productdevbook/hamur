import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  getComputedStyle,
  getParentNode,
  isElement,
  isHTMLElement,
  isLastTraversableNode,
  isShadowRoot,
} from '@floating-ui/utils/dom'
import { createChangeEventDetails, makeEventPreventable, REASONS } from '@hamur/ui-core'
import { createAttribute } from './createAttribute'
import { isEventTargetWithin, isRootElement } from './element'
import { isReactEvent, isVirtualClick } from './event'
import { getNodeChildren } from './nodes'
import { Timeout } from './timeout'

type PressType = 'intentional' | 'sloppy'
type PressTypes = PressType | { mouse: PressType; touch: PressType }

// Floating elements number themselves when they open, during render, which reaches parents before
// their children. An Escape that reaches the document (focus is on `body` after a backdrop press,
// for example) bypasses the floating elements' own `onKeyDown` handlers, and `stopPropagation()`
// can't stop the other document listeners. So each open floating element records its number for the
// event in the capture phase, and the newest one that doesn't let Escape bubble handles it, along
// with any newer ones that do.
let openCount = 0
const escapeLayers = new WeakMap<Event, number>()

/**
 * The keydowns whose part handlers a renderer runs from one later listener on the document (web):
 * the Escape dismissal waits for them, and an event one of them stopped does not dismiss, as the
 * stop keeps it from a framework's root. `stopped` is undefined while they have not run.
 */
const routedKeys = new WeakMap<
  Event,
  { before: boolean; stopped?: boolean; held: (() => void)[] }
>()

/** Runs `run` now, or once the routed part handlers ran; set by the first routed event. */
let afterRouted = (_event: Event, run: () => void) => run()

/** A renderer's capture listener on a part: the event is preventable, and an Escape dismissal waits. */
export function armRoutedEvent(event: Event) {
  afterRouted = afterRoutedKeys
  makeEventPreventable(event)
  if (event.type === 'keydown' && !routedKeys.has(event))
    routedKeys.set(event, { before: event.cancelBubble, held: [] })
}

/** The part handlers ran: the held dismissals run unless one of them stopped the event. */
export function endRoutedDispatch(event: Event) {
  delete (event as { currentTarget?: unknown }).currentTarget
  const route = routedKeys.get(event)
  if (!route || route.stopped !== undefined) return
  route.stopped = !route.before && event.cancelBubble
  for (const run of route.held.splice(0)) if (!route.stopped) run()
}

function afterRoutedKeys(event: Event, run: () => void) {
  const route = routedKeys.get(event)
  if (!route) run()
  else if (route.stopped === undefined) route.held.push(run)
  else if (!route.stopped) run()
}

export function nextOpenLayer() {
  openCount += 1
  return openCount
}

export function normalizeProp(
  normalizable?: boolean | { escapeKey?: boolean | undefined; outsidePress?: boolean | undefined },
) {
  return {
    escapeKey:
      typeof normalizable === 'boolean' ? normalizable : (normalizable?.escapeKey ?? false),
    outsidePress:
      typeof normalizable === 'boolean' ? normalizable : (normalizable?.outsidePress ?? true),
  }
}

export interface DismissStore {
  readonly context: any
  select(key: 'open' | 'positionerElement' | 'anchorElement'): any
  setOpen(open: boolean, eventDetails: any): void
}

export interface DismissTree {
  nodesRef: { current: any[] }
}

/** Latest values of what `Dismiss` reads. */
export interface DismissParams {
  store: DismissStore
  tree: DismissTree | null | undefined
  open: boolean
  enabled: boolean
  escapeKey: boolean
  outsidePress: boolean | ((event: MouseEvent | TouchEvent) => boolean)
  outsidePressEvent: PressTypes | (() => PressTypes)
  referencePress: () => boolean
  bubbles: Parameters<typeof normalizeProp>[0]
  /** Tells a press-less click from a physical one; defaults to `isVirtualClick`. */
  isVirtualClick?: (event: MouseEvent | PointerEvent) => boolean
}

const native = (event: any) => (isReactEvent(event) ? event.nativeEvent : event)

/** Closes a popup when the user presses `Escape` or outside of it. */
/**
 * The capture handlers of the floating props. React bubbles a press in a portaled popup through
 * the popups above it in the component tree; the adapters forward these to get the same.
 */
export const DISMISS_CAPTURE_KEYS = [
  'onClickCapture',
  'onMouseDownCapture',
  'onPointerDownCapture',
  'onMouseUpCapture',
  'onTouchEndCapture',
  'onTouchMoveCapture',
] as const

/** The DOM event each of `DISMISS_CAPTURE_KEYS` handles. */
export const DISMISS_CAPTURE_EVENT_TYPES: Record<(typeof DISMISS_CAPTURE_KEYS)[number], string> = {
  onClickCapture: 'click',
  onMouseDownCapture: 'mousedown',
  onPointerDownCapture: 'pointerdown',
  onMouseUpCapture: 'mouseup',
  onTouchEndCapture: 'touchend',
  onTouchMoveCapture: 'touchmove',
}

export class Dismiss {
  private pressStartedInsideRef = { current: false }
  private pressStartPreventedRef = { current: false }
  // Ignore only the very next outside click after dragging from inside to outside.
  private suppressNextOutsideClickRef = { current: false }
  // A click whose press began before the floating element opened is the tail of that
  // gesture (e.g. the drag-release that opened it), not a new outside press.
  private sawPressWhileOpenRef = { current: false }
  private compositionEndPendingRef = { current: false }
  private currentPointerTypeRef = { current: '' as PointerEvent['pointerType'] }

  // An adapter that delegates element events to the document (Svelte) delivers the same key press to
  // both the element handler and the document listener, because `stopPropagation` does not stop
  // other listeners on the same node. React and Vue stop it before it reaches the document.
  private layer = 0
  private handledEscapeEvents = new WeakSet<Event>()

  private touchStateRef = {
    current: null as {
      startTime: number
      startX: number
      startY: number
      dismissOnTouchEnd: boolean
      dismissOnMouseDown: boolean
    } | null,
  }

  private cancelDismissOnEndTimeout = new Timeout()
  private clearInsideReactTreeTimeout = new Timeout()
  // Outlives effect re-runs so a pending reset can't leave `compositionEndPendingRef` stuck.
  private compositionTimeout = new Timeout()

  constructor(private getParams: () => DismissParams) {}

  /** Clears the timers that outlive `connect`. */
  dispose() {
    this.cancelDismissOnEndTimeout.clear()
    this.compositionTimeout.clear()
    this.clearInsideReactTree()
  }

  clearInsideReactTree = () => {
    this.clearInsideReactTreeTimeout.clear()
    this.getParams().store.context.insideReactTree = false
  }

  private hasBlockingChild(bubbleKey: 'escapeKeyBubbles' | 'outsidePressBubbles') {
    const { store, tree } = this.getParams()
    const nodeId = store.context.positioning?.nodeId
    const children = tree ? getNodeChildren(tree.nodesRef.current, nodeId) : []

    return children.some(
      (child) => child.context?.open && !child.context.rootStore.context[bubbleKey],
    )
  }

  private isEventWithinOwnElements(event: Event) {
    const { store } = this.getParams()
    return (
      isEventTargetWithin(event, store.select('positionerElement')) ||
      isEventTargetWithin(event, store.select('anchorElement')) ||
      Array.from<Element>(store.context.insideElements ?? []).some((element) =>
        isEventTargetWithin(event, element),
      )
    )
  }

  closeOnReferencePress = (event: any) => {
    const { store, referencePress } = this.getParams()
    if (!referencePress()) {
      return
    }
    store.setOpen(false, createChangeEventDetails(REASONS.triggerPress, native(event)))
  }

  closeOnEscapeKeyDown = (event: any) => {
    const { store, open, enabled, escapeKey, bubbles } = this.getParams()
    if (!open || !enabled || !escapeKey || event.key !== 'Escape') {
      return
    }

    const { escapeKey: escapeKeyBubbles } = normalizeProp(bubbles)
    const nativeEvent = native(event) as KeyboardEvent
    if (this.layer < (escapeLayers.get(nativeEvent) ?? 0)) {
      return
    }
    // Key code 229 indicates that an IME is processing the key event.
    const isImeKey = nativeEvent.keyCode === 229

    // Wait until IME is settled. Pressing `Escape` while composing should
    // close the compose menu, but not the floating element. The ref covers Safari, which fires
    // `compositionend` before `keydown`; the native event identifies an active composition.
    if (this.compositionEndPendingRef.current || nativeEvent.isComposing || isImeKey) {
      return
    }

    if (!escapeKeyBubbles && this.hasBlockingChild('escapeKeyBubbles')) {
      return
    }

    if (this.handledEscapeEvents.has(nativeEvent)) {
      return
    }
    this.handledEscapeEvents.add(nativeEvent)

    const eventDetails = createChangeEventDetails(REASONS.escapeKey, nativeEvent)

    store.setOpen(false, eventDetails)

    if (!eventDetails.isCanceled) {
      event.preventDefault()
    }

    if (!escapeKeyBubbles && !eventDetails.isPropagationAllowed) {
      event.stopPropagation()
    }
  }

  markInsideReactTree = () => {
    this.getParams().store.context.insideReactTree = true
    this.clearInsideReactTreeTimeout.start(0, this.clearInsideReactTree)
  }

  markPressStartedInsideReactTree = (event: any) => {
    const { store, open, enabled } = this.getParams()
    if (!open || !enabled || event.button !== 0) {
      return
    }

    const target = getTarget(native(event)) as Element | null

    // Only treat presses that start within the floating DOM subtree as inside.
    // This avoids suppressing parent dismissal when interacting with nested portals.
    if (!contains(store.select('positionerElement'), target)) {
      return
    }

    if (!this.pressStartedInsideRef.current) {
      this.pressStartedInsideRef.current = true
      this.pressStartPreventedRef.current = false
    }
  }

  markInsidePressStartPrevented = (event: any) => {
    const { open, enabled } = this.getParams()
    if (!open || !enabled) {
      return
    }

    if (!(event.defaultPrevented || native(event).defaultPrevented)) {
      return
    }

    if (this.pressStartedInsideRef.current) {
      this.pressStartPreventedRef.current = true
    }
  }

  /** A same-batch close+reopen never renders closed, so only `openchange` sees that boundary. */
  handleOpenChange = (details: { open: boolean }) => {
    // Only the closing half ends the session: `setOpen(true)` on an already-open
    // element (hovering an inactive trigger) must not drop a press mid-gesture.
    if (!details.open) {
      this.sawPressWhileOpenRef.current = false
    }
  }

  /** Adds the document listeners. `layer` orders this popup for an Escape on the document. */
  connect(positionerElement: Element | null, layer: number) {
    const { store, tree, open, enabled, escapeKey, outsidePress, bubbles } = this.getParams()
    const storeContext = store.context
    const { escapeKey: escapeKeyBubbles, outsidePress: outsidePressBubbles } =
      normalizeProp(bubbles)
    const outsidePressEnabled = outsidePress !== false

    if (!open || !enabled) {
      // Reset in the body, not the cleanup, which also runs when a dependency changes mid-gesture.
      if (!open) {
        this.sawPressWhileOpenRef.current = false
        this.compositionEndPendingRef.current = false
        this.currentPointerTypeRef.current = ''
        this.touchStateRef.current = null
      }
      return this.clearInsideReactTree
    }

    this.layer = layer
    storeContext.escapeKeyBubbles = escapeKeyBubbles
    storeContext.outsidePressBubbles = outsidePressBubbles

    const preventedPressSuppressionTimeout = new Timeout()
    const doc = ownerDocument(positionerElement)

    const handleCompositionEnd = () => {
      // Safari fires `compositionend` before `keydown`, so we need to wait
      // until the next tick before dismissing. Open this bounded window on compositionend
      // even when the composition began while the popup was closed.
      // https://bugs.webkit.org/show_bug.cgi?id=165004
      this.compositionEndPendingRef.current = true
      this.compositionTimeout.start(
        // 0ms or 1ms don't work in Safari. 5ms appears to consistently work.
        // Only apply to WebKit for the test to remain 0ms.
        platform.engine.webkit ? 5 : 0,
        () => {
          this.compositionEndPendingRef.current = false
        },
      )
    }

    const suppressImmediateOutsideClickAfterPreventedStart = () => {
      this.suppressNextOutsideClickRef.current = true
      // Firefox can emit the synthetic outside click in a later task after
      // pointer lock exit, so microtask clearing is too early here.
      preventedPressSuppressionTimeout.start(0, () => {
        this.suppressNextOutsideClickRef.current = false
      })
    }

    const resetPressStartState = () => {
      this.pressStartedInsideRef.current = false
      this.pressStartPreventedRef.current = false
    }

    const getOutsidePressEvent = (): PressType => {
      const type = this.currentPointerTypeRef.current as 'pen' | 'mouse' | 'touch' | ''
      const computedType = type === 'pen' || !type ? 'mouse' : type

      const outsidePressEventValue = this.getParams().outsidePressEvent
      const resolved =
        typeof outsidePressEventValue === 'function'
          ? outsidePressEventValue()
          : outsidePressEventValue

      if (typeof resolved === 'string') {
        return resolved
      }

      return resolved[computedType]
    }

    const shouldIgnoreEvent = (event: Event) => {
      const computedOutsidePressEvent = getOutsidePressEvent()
      return (
        (computedOutsidePressEvent === 'intentional' && event.type !== 'click') ||
        (computedOutsidePressEvent === 'sloppy' && event.type === 'click')
      )
    }

    const isEventWithinFloatingTree = (event: Event) => {
      const nodeId = storeContext.positioning?.nodeId
      const targetIsInsideChildren =
        tree &&
        getNodeChildren(tree.nodesRef.current, nodeId).some((node) =>
          isEventTargetWithin(event, node.context?.elements.floating),
        )

      return this.isEventWithinOwnElements(event) || targetIsInsideChildren
    }

    const closeOnPressOutside = (event: MouseEvent | PointerEvent | TouchEvent) => {
      if (shouldIgnoreEvent(event)) {
        // A new press began outside the floating element and its trigger. Clear any
        // leftover drag-out suppression so this press's eventual click can dismiss.
        if (event.type !== 'click' && !this.isEventWithinOwnElements(event)) {
          preventedPressSuppressionTimeout.clear()
          this.suppressNextOutsideClickRef.current = false
        }
        this.clearInsideReactTree()
        return
      }

      if (storeContext.insideReactTree) {
        this.clearInsideReactTree()
        return
      }

      const target = getTarget(event)
      const inertSelector = `[${createAttribute('inert')}]`
      const targetRoot = isElement(target) ? target.getRootNode() : null
      const markers = Array.from(
        (isShadowRoot(targetRoot)
          ? targetRoot
          : ownerDocument(store.select('positionerElement'))
        ).querySelectorAll(inertSelector),
      )

      const triggers = store.context.triggerElements

      // If another trigger is clicked, don't close the floating element.
      if (
        target &&
        (triggers.hasElement(target as Element) ||
          triggers.hasMatchingElement((trigger: Element) => contains(trigger, target as Element)))
      ) {
        return
      }

      let targetRootAncestor = isElement(target) ? target : null
      while (targetRootAncestor && !isLastTraversableNode(targetRootAncestor)) {
        const nextParent = getParentNode(targetRootAncestor)
        if (isLastTraversableNode(nextParent) || !isElement(nextParent)) {
          break
        }

        targetRootAncestor = nextParent
      }

      // Check if the click occurred on a third-party element injected after the
      // floating element rendered.
      if (
        markers.length &&
        isElement(target) &&
        !isRootElement(target) &&
        // Clicked on a direct ancestor (e.g. FloatingOverlay).
        !contains(target, store.select('positionerElement')) &&
        // If the target root element contains none of the markers, then the
        // element was injected after the floating element rendered.
        markers.every((marker) => !contains(targetRootAncestor, marker))
      ) {
        return
      }

      // Check if the click occurred on the scrollbar
      // Skip for touch events: scrollbars don't receive touch events on most platforms
      if (isHTMLElement(target) && !('touches' in event)) {
        const lastTraversableNode = isLastTraversableNode(target)
        const style = getComputedStyle(target)
        const scrollRe = /auto|scroll/
        const isScrollableX = lastTraversableNode || scrollRe.test(style.overflowX)
        const isScrollableY = lastTraversableNode || scrollRe.test(style.overflowY)

        const canScrollX =
          isScrollableX && target.clientWidth > 0 && target.scrollWidth > target.clientWidth
        const canScrollY =
          isScrollableY && target.clientHeight > 0 && target.scrollHeight > target.clientHeight

        const isRTL = style.direction === 'rtl'

        // Check click position relative to scrollbar.
        // In some browsers it is possible to change the <body> (or window)
        // scrollbar to the left side, but is very rare and is difficult to
        // check for. Plus, for modal dialogs with backdrops, it is more
        // important that the backdrop is checked but not so much the window.
        const pressedVerticalScrollbar =
          canScrollY &&
          (isRTL
            ? event.offsetX <= target.offsetWidth - target.clientWidth
            : event.offsetX > target.clientWidth)

        const pressedHorizontalScrollbar = canScrollX && event.offsetY > target.clientHeight

        if (pressedVerticalScrollbar || pressedHorizontalScrollbar) {
          return
        }
      }

      if (isEventWithinFloatingTree(event)) {
        return
      }

      // Only `click` events reach this point in intentional mode.
      if (getOutsidePressEvent() === 'intentional') {
        // Press-less clicks (keyboard, assistive technology, `element.click()`) report no
        // click count; `isVirtualClick` also catches the ones that do.
        if (
          (event as MouseEvent).detail !== 0 &&
          !(this.getParams().isVirtualClick ?? isVirtualClick)(event as MouseEvent) &&
          !this.sawPressWhileOpenRef.current
        ) {
          return
        }

        // A press that starts inside and ends outside gets one suppressed
        // outside click. Run this after inside-target checks so inside clicks
        // don't consume the one-shot suppression.
        if (this.suppressNextOutsideClickRef.current) {
          preventedPressSuppressionTimeout.clear()
          this.suppressNextOutsideClickRef.current = false
          return
        }
      }

      if (typeof outsidePress === 'function' && !outsidePress(event)) {
        return
      }

      if (this.hasBlockingChild('outsidePressBubbles')) {
        return
      }

      store.setOpen(false, createChangeEventDetails(REASONS.outsidePress, event))
      this.clearInsideReactTree()
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        getOutsidePressEvent() !== 'sloppy' ||
        event.pointerType === 'touch' ||
        !store.select('open') ||
        !enabled ||
        this.isEventWithinOwnElements(event)
      ) {
        return
      }

      closeOnPressOutside(event)
    }

    const handleTouchStart = (event: TouchEvent) => {
      if (
        getOutsidePressEvent() !== 'sloppy' ||
        !store.select('open') ||
        !enabled ||
        this.isEventWithinOwnElements(event)
      ) {
        return
      }

      const touch = event.touches[0]
      if (touch) {
        this.touchStateRef.current = {
          startTime: Date.now(),
          startX: touch.clientX,
          startY: touch.clientY,
          dismissOnTouchEnd: false,
          dismissOnMouseDown: true,
        }

        this.cancelDismissOnEndTimeout.start(1000, () => {
          if (this.touchStateRef.current) {
            this.touchStateRef.current.dismissOnTouchEnd = false
            this.touchStateRef.current.dismissOnMouseDown = false
          }
        })
      }
    }

    function addTargetEventListenerOnce<EventType extends Event>(
      event: EventType,
      listener: (event: EventType) => void,
    ) {
      const target = getTarget(event)

      if (!target) {
        return
      }

      const unsubscribe = addEventListener(target, event.type, () => {
        listener(event)
        unsubscribe()
      })
    }

    const handleTouchStartCapture = (event: TouchEvent) => {
      this.currentPointerTypeRef.current = 'touch'
      addTargetEventListenerOnce(event, handleTouchStart)
    }

    const closeOnPressOutsideCapture = (event: PointerEvent | MouseEvent) => {
      this.cancelDismissOnEndTimeout.clear()

      // Only `pointerdown` marks a press; `mousedown` is its compatibility event, and
      // counting it would misattribute a gesture that started before open.
      if (event.type === 'pointerdown') {
        // Only a primary press can produce a `click`.
        if (event.button === 0) {
          this.sawPressWhileOpenRef.current = true
        }
        this.currentPointerTypeRef.current = (event as PointerEvent).pointerType
      }

      if (
        event.type === 'mousedown' &&
        this.touchStateRef.current &&
        !this.touchStateRef.current.dismissOnMouseDown
      ) {
        return
      }

      addTargetEventListenerOnce(event, (targetEvent) => {
        if (targetEvent.type === 'pointerdown') {
          handlePointerDown(targetEvent as PointerEvent)
        } else {
          closeOnPressOutside(targetEvent as MouseEvent)
        }
      })
    }

    const handlePressEndCapture = (event: PointerEvent | MouseEvent) => {
      // A cancelled gesture produces no click. Not cleared on `pointerup`: the click
      // fires after it and must still find the press.
      if (event.type === 'pointercancel') {
        this.sawPressWhileOpenRef.current = false
      }

      if (!this.pressStartedInsideRef.current) {
        return
      }

      const pressStartedInsideDefaultPrevented = this.pressStartPreventedRef.current
      resetPressStartState()

      if (getOutsidePressEvent() !== 'intentional') {
        return
      }

      if (event.type === 'pointercancel') {
        if (pressStartedInsideDefaultPrevented) {
          suppressImmediateOutsideClickAfterPreventedStart()
        }
        return
      }

      if (isEventWithinFloatingTree(event)) {
        return
      }

      // If pointerdown was prevented, no click may be generated for that
      // interaction. However, Firefox may still emit an immediate click after
      // pointerup (e.g. NumberField scrub with pointer lock), so suppress for
      // one tick to absorb that synthetic click only.
      if (pressStartedInsideDefaultPrevented) {
        suppressImmediateOutsideClickAfterPreventedStart()
        return
      }

      // Avoid suppressing when outsidePress explicitly ignores this target.
      if (typeof outsidePress === 'function' && !outsidePress(event as MouseEvent)) {
        return
      }

      preventedPressSuppressionTimeout.clear()
      this.suppressNextOutsideClickRef.current = true
      this.clearInsideReactTree()
    }

    const handleTouchMove = (event: TouchEvent) => {
      if (
        getOutsidePressEvent() !== 'sloppy' ||
        !this.touchStateRef.current ||
        this.isEventWithinOwnElements(event)
      ) {
        return
      }

      const touch = event.touches[0]
      if (!touch) {
        return
      }

      const deltaX = Math.abs(touch.clientX - this.touchStateRef.current.startX)
      const deltaY = Math.abs(touch.clientY - this.touchStateRef.current.startY)
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)

      if (distance > 5) {
        this.touchStateRef.current.dismissOnTouchEnd = true
      }

      if (distance > 10) {
        closeOnPressOutside(event)
        this.cancelDismissOnEndTimeout.clear()
        this.touchStateRef.current = null
      }
    }

    const handleTouchMoveCapture = (event: TouchEvent) => {
      addTargetEventListenerOnce(event, handleTouchMove)
    }

    const handleTouchEnd = (event: TouchEvent) => {
      if (
        getOutsidePressEvent() !== 'sloppy' ||
        !this.touchStateRef.current ||
        this.isEventWithinOwnElements(event)
      ) {
        return
      }

      if (this.touchStateRef.current.dismissOnTouchEnd) {
        closeOnPressOutside(event)
      }

      this.cancelDismissOnEndTimeout.clear()
      this.touchStateRef.current = null
    }

    const handleTouchEndCapture = (event: TouchEvent) => {
      addTargetEventListenerOnce(event, handleTouchEnd)
    }

    const unsubscribe = mergeCleanups(
      escapeKey &&
        mergeCleanups(
          addEventListener(
            doc,
            'keydown',
            (event) => {
              if (!escapeKeyBubbles) {
                escapeLayers.set(event, Math.max(escapeLayers.get(event) ?? 0, layer))
              }
            },
            true,
          ),
          addEventListener(doc, 'keydown', (event) =>
            afterRouted(event, () => this.closeOnEscapeKeyDown(event)),
          ),
          addEventListener(doc, 'compositionend', handleCompositionEnd),
        ),
      outsidePressEnabled &&
        mergeCleanups(
          addEventListener(doc, 'click', closeOnPressOutsideCapture, true),
          addEventListener(doc, 'pointerdown', closeOnPressOutsideCapture, true),
          addEventListener(doc, 'pointerup', handlePressEndCapture, true),
          addEventListener(doc, 'pointercancel', handlePressEndCapture, true),
          addEventListener(doc, 'mousedown', closeOnPressOutsideCapture, true),
          addEventListener(doc, 'mouseup', handlePressEndCapture, true),
          addEventListener(doc, 'touchstart', handleTouchStartCapture, {
            capture: true,
            passive: true,
          }),
          addEventListener(doc, 'touchmove', handleTouchMoveCapture, {
            capture: true,
            passive: true,
          }),
          addEventListener(doc, 'touchend', handleTouchEndCapture, {
            capture: true,
            passive: true,
          }),
        ),
    )

    return () => {
      unsubscribe()
      preventedPressSuppressionTimeout.clear()
      resetPressStartState()
      this.suppressNextOutsideClickRef.current = false
    }
  }

  /** Props for the trigger. */
  getReferenceProps() {
    return {
      onKeyDown: this.closeOnEscapeKeyDown,
      onPointerDown: this.closeOnReferencePress,
      onClick: this.closeOnReferencePress,
    }
  }

  /** Props for the popup. */
  getFloatingProps() {
    return {
      onKeyDown: this.closeOnEscapeKeyDown,
      // `onMouseDown` may be blocked if `event.preventDefault()` is called in
      // `onPointerDown`, such as with <NumberField.ScrubArea>.
      // See https://github.com/mui/base-ui/pull/3379
      onPointerDown: this.markInsidePressStartPrevented,
      onMouseDown: this.markInsidePressStartPrevented,
      onClickCapture: this.markInsideReactTree,
      onMouseDownCapture: (event: any) => {
        this.markInsideReactTree()
        this.markPressStartedInsideReactTree(event)
      },
      onPointerDownCapture: (event: any) => {
        this.markInsideReactTree()
        this.markPressStartedInsideReactTree(event)
      },
      onMouseUpCapture: this.markInsideReactTree,
      onTouchEndCapture: this.markInsideReactTree,
      onTouchMoveCapture: this.markInsideReactTree,
    }
  }
}
