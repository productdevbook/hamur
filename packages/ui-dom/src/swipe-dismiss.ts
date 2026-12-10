import {
  applyDirectionalDamping,
  canSwipeFromScrollEdge,
  DEFAULT_SWIPE_IGNORE_SELECTOR,
  DEFAULT_SWIPE_THRESHOLD,
  getCandidateSwipeDirection,
  getDisplacement,
  getDragTransform,
  getSwipeAllowance,
  getSwipeProgress,
  getSwipeReleaseVelocity,
  getValidTimeStamp,
  hasPrimaryMouseButton,
  pickDismissDirection,
  recordDragSample,
  REVERSE_CANCEL_THRESHOLD,
  updateSwipeCancelBaseline,
} from '@hamur/ui-core'
import type {
  SwipeDirection,
  SwipeDragSample,
  SwipePoint,
  SwipeProgressDetails,
} from '@hamur/ui-core'
import { clamp } from '@hamur/ui-utils/clamp'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { findScrollableAncestor, findScrollableTouchTarget, getElementAtPoint } from './scrollable'
import type { ScrollAxis } from './scrollable'
import { getElementTransform } from './tabs'

export type { SwipeDirection }

export type SwipeDismissNativeEvent = PointerEvent | TouchEvent

export interface SwipeDismissDetails {
  nativeEvent: SwipeDismissNativeEvent
  direction: SwipeDirection | undefined
}

export type SwipeDismissProgressDetails = SwipeProgressDetails

export interface SwipeDismissState {
  /** Whether a swipe is in progress. */
  swiping: boolean
  /** The direction of the swipe in progress, or of the one that dismissed. */
  swipeDirection: SwipeDirection | undefined
  /** Whether the last swipe dismissed. */
  dragDismissed: boolean
}

/** What the controller reads from an event; the adapters pass the native event. */
export interface SwipeDismissInput {
  /** The native pointer or touch event. */
  event: SwipeDismissNativeEvent
  /**
   * The element the handler is attached to. A native event's own `currentTarget` is unreliable when
   * the adapter delegates events (React), so it is passed along.
   */
  currentTarget: HTMLElement
  /** The adapter's timestamp for the event; defaults to the native one. */
  timeStamp?: number | undefined
}

export interface SwipeDismissParams {
  enabled: boolean
  directions: SwipeDirection[]
  getElement: () => HTMLElement | null
  movementCssVars: { x: string; y: string }
  /**
   * The minimum distance (in pixels) the pointer must travel from the initial swipe point
   * before the gesture is considered a dismiss.
   * @default 40
   */
  swipeThreshold?:
    | number
    | ((details: { element: HTMLElement; direction: SwipeDirection }) => number)
    | undefined
  /**
   * If provided, swiping will only begin once this returns true.
   * The predicate is evaluated on start and on subsequent move events while the pointer is down.
   */
  canStart?: ((position: SwipePoint, details: SwipeDismissDetails) => boolean) | undefined
  /**
   * If true, swiping won't start when the gesture begins within a scrollable element.
   * @default false
   */
  ignoreScrollableAncestors?: boolean | undefined
  /**
   * If false, touch interactions can start swiping on interactive elements
   * that are ignored during pointer swipes.
   * @default true
   */
  ignoreSelectorWhenTouch?: boolean | undefined
  /**
   * Whether to apply drag transform and movement styles to the element imperatively during a swipe.
   * @default true
   */
  trackDrag?: boolean | undefined
  onSwipeStart?: ((event: SwipeDismissNativeEvent) => void) | undefined
  onProgress?: ((progress: number, details?: SwipeDismissProgressDetails) => void) | undefined
  onCancel?: ((event: SwipeDismissNativeEvent) => void) | undefined
  /** Called when the swipe interaction starts or ends. */
  onSwipingChange?: ((swiping: boolean) => void) | undefined
  /**
   * Called when the swipe interaction ends. Returning `true` or `false`
   * overrides the default dismissal behavior.
   */
  onRelease?:
    | ((details: {
        event: SwipeDismissNativeEvent
        direction: SwipeDirection | undefined
        deltaX: number
        deltaY: number
        velocityX: number
        velocityY: number
        releaseVelocityX: number
        releaseVelocityY: number
      }) => boolean | void)
    | undefined
  onDismiss?:
    | ((event: SwipeDismissNativeEvent, details: { direction: SwipeDirection }) => void)
    | undefined
  /** Called when `swiping`, `swipeDirection` or `dragDismissed` changed, so the adapter can render. */
  onStateChange?: ((state: SwipeDismissState) => void) | undefined
}

function safelyChangePointerCapture(
  element: HTMLElement,
  pointerId: number,
  method: 'setPointerCapture' | 'releasePointerCapture',
) {
  const pointerCaptureMethod = element[method]
  if (typeof pointerCaptureMethod !== 'function') {
    return
  }

  try {
    pointerCaptureMethod.call(element, pointerId)
  } catch (error) {
    if (error && typeof error === 'object' && 'name' in error && error.name === 'NotFoundError') {
      return
    }
    throw error
  }
}

function isTouchEvent(event: SwipeDismissNativeEvent): event is TouchEvent {
  return 'touches' in event
}

function getPrimaryPointerPosition(event: SwipeDismissNativeEvent): SwipePoint | null {
  if (isTouchEvent(event)) {
    const touch = event.touches[0]
    return touch ? { x: touch.clientX, y: touch.clientY } : null
  }

  return { x: event.clientX, y: event.clientY }
}

function isTouchLikeEvent(event: SwipeDismissNativeEvent) {
  return isTouchEvent(event) || event.pointerType === 'touch'
}

/**
 * Tracks a swipe gesture on an element: the drag offset and its damping, the direction the user
 * intends, the progress, the velocity at release, and the imperative drag styles. Feed it the
 * pointer or touch events (`handleStart`, `handleMove`, `handleEnd`); it reports through the
 * callbacks of `getParams()` and `onStateChange`.
 */
export class SwipeDismissController {
  private state: SwipeDismissState = {
    swiping: false,
    swipeDirection: undefined,
    dragDismissed: false,
  }

  private dragStartPos: SwipePoint = { x: 0, y: 0 }
  private dragOffset: SwipePoint = { x: 0, y: 0 }
  private lastMovePos: SwipePoint | null = null
  private initialTransform = { x: 0, y: 0, scale: 1 }
  private intendedSwipeDirection: SwipeDirection | undefined = undefined
  private maxSwipeDisplacement = 0
  private cancelledSwipe = false
  private swipeCancelBaseline: SwipePoint = { x: 0, y: 0 }
  private isFirstPointerMove = false
  private pendingSwipe = false
  private pendingSwipeStartPos: SwipePoint | null = null
  private swipeFromScrollable = false
  private sawPrimaryButtonsOnMove = false
  private elementSize = { width: 0, height: 0 }
  private swipeProgress = 0
  private swipeThreshold = DEFAULT_SWIPE_THRESHOLD
  private swipeThresholdFunction:
    | ((details: { element: HTMLElement; direction: SwipeDirection }) => number)
    | null = null
  private swipeStartTime: number | null = null
  private velocityState: {
    lastSample: SwipeDragSample | null
    hasStationarySample: boolean
    velocity: SwipePoint
  } = { lastSample: null, hasStationarySample: false, velocity: { x: 0, y: 0 } }
  private lastProgressDetails: SwipeProgressDetails | null = null
  private dragStyleSnapshot: [string, string] | null = null

  constructor(private readonly getParams: () => SwipeDismissParams) {}

  /** The swiping flag, the direction and whether the last swipe dismissed. */
  getState(): SwipeDismissState {
    return this.state
  }

  dispose = () => {
    this.dragStyleSnapshot = null
  }

  private setState(patch: Partial<SwipeDismissState>) {
    const next = { ...this.state, ...patch }
    if (
      next.swiping === this.state.swiping &&
      next.swipeDirection === this.state.swipeDirection &&
      next.dragDismissed === this.state.dragDismissed
    ) {
      return
    }
    this.state = next
    this.getParams().onStateChange?.(next)
  }

  private setSwiping(swiping: boolean) {
    if (this.state.swiping === swiping) {
      return
    }

    this.setState({ swiping })
    this.getParams().onSwipingChange?.(swiping)
  }

  private get swipeThresholdDefault() {
    const { swipeThreshold } = this.getParams()
    return Math.max(
      0,
      typeof swipeThreshold === 'number' ? swipeThreshold : DEFAULT_SWIPE_THRESHOLD,
    )
  }

  private get primaryDirection() {
    const { directions } = this.getParams()
    return directions.length === 1 ? directions[0] : undefined
  }

  // Consumers only pass directions on a single axis.
  private get scrollAxis(): ScrollAxis {
    const allowance = getSwipeAllowance(this.getParams().directions)
    return allowance.left || allowance.right ? 'horizontal' : 'vertical'
  }

  private resolveSwipeThreshold(direction: SwipeDirection | undefined) {
    if (!direction) {
      return
    }

    const element = this.getParams().getElement()
    const thresholdFunction = this.swipeThresholdFunction
    if (!element || !thresholdFunction) {
      return
    }

    this.swipeThreshold = Math.max(0, thresholdFunction({ element, direction }))
  }

  private updateSwipeProgress(progress: number, details?: SwipeProgressDetails) {
    const nextProgress = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0
    const progressChanged = nextProgress !== this.swipeProgress
    let detailsChanged = false

    if (details) {
      const lastDetails = this.lastProgressDetails

      detailsChanged =
        !lastDetails ||
        lastDetails.deltaX !== details.deltaX ||
        lastDetails.deltaY !== details.deltaY ||
        lastDetails.direction !== details.direction
    }

    if (!progressChanged && !detailsChanged) {
      return
    }

    this.swipeProgress = nextProgress
    if (details) {
      this.lastProgressDetails = details
    } else if (progressChanged) {
      this.lastProgressDetails = null
    }
    this.getParams().onProgress?.(nextProgress, details)
  }

  private syncDragStyles(swiping: boolean) {
    const { trackDrag = true, getElement, movementCssVars } = this.getParams()
    const element = getElement()
    if (!trackDrag || !element) {
      if (!swiping) {
        this.dragStyleSnapshot = null
      }
      return
    }

    const style = element.style
    const dragStyleSnapshot = this.dragStyleSnapshot
    if (swiping) {
      if (!dragStyleSnapshot) {
        this.dragStyleSnapshot = [style.transition, style.transform]
      }

      style.transition = 'none'
    } else if (dragStyleSnapshot) {
      ;[style.transition, style.transform] = dragStyleSnapshot
      this.dragStyleSnapshot = null
    }

    const deltaX = this.dragOffset.x - this.initialTransform.x
    const deltaY = this.dragOffset.y - this.initialTransform.y

    if (swiping) {
      style.transform = getDragTransform(this.dragOffset, this.initialTransform.scale)
    }

    style.setProperty(movementCssVars.x, `${deltaX}px`)
    style.setProperty(movementCssVars.y, `${deltaY}px`)
  }

  private recordSample(offset: SwipePoint, timeStamp: number | null) {
    recordDragSample(this.velocityState, offset, timeStamp)
  }

  private clearVelocity() {
    this.velocityState = { lastSample: null, hasStationarySample: false, velocity: { x: 0, y: 0 } }
  }

  /** Forgets the gesture and the drag styles; called when the element closes. */
  reset = () => {
    this.setState({ swipeDirection: undefined })
    this.setSwiping(false)
    this.setState({ dragDismissed: false })
    this.updateSwipeProgress(0)

    this.swipeThreshold = this.swipeThresholdDefault
    this.swipeThresholdFunction = null
    this.dragStartPos = { x: 0, y: 0 }
    this.dragOffset = { x: 0, y: 0 }
    this.initialTransform = { x: 0, y: 0, scale: 1 }
    this.intendedSwipeDirection = undefined
    this.maxSwipeDisplacement = 0
    this.cancelledSwipe = false
    this.swipeCancelBaseline = { x: 0, y: 0 }
    this.isFirstPointerMove = false
    this.lastMovePos = null
    this.pendingSwipe = false
    this.pendingSwipeStartPos = null
    this.swipeFromScrollable = false
    this.sawPrimaryButtonsOnMove = false
    this.elementSize = { width: 0, height: 0 }
    this.swipeStartTime = null
    this.clearVelocity()
    this.lastProgressDetails = null
    this.syncDragStyles(false)
  }

  private getTargetAtPoint(position: SwipePoint, nativeEvent: Event) {
    const root = this.getParams().getElement()?.getRootNode()
    const elementAtPoint = getElementAtPoint(root, position.x, position.y)
    const target = elementAtPoint ?? getTarget(nativeEvent)
    return target as HTMLElement | null
  }

  private findGestureScrollableTouchTarget(
    target: EventTarget | null,
    root: HTMLElement,
  ): HTMLElement | null {
    // The swiped element is positioned relative to the viewport, so the page scroller must not
    // gate the gesture (a reset like `html, body { height: 100%; overflow: auto }` makes `body`
    // a real scroll container). The drawer viewport's native touchmove handler already ignores it.
    const scrollTarget = findScrollableTouchTarget(target, root, this.scrollAxis)
    const doc = ownerDocument(scrollTarget)
    return scrollTarget === doc.body || scrollTarget === doc.documentElement ? null : scrollTarget
  }

  private startSwipeAtPosition(
    event: SwipeDismissNativeEvent,
    timeStamp: number,
    position: SwipePoint,
    startOptions?: {
      ignoreScrollableTarget?: boolean | undefined
      ignoreScrollableAncestors?: boolean | undefined
    },
  ) {
    const params = this.getParams()
    const { ignoreSelectorWhenTouch = true, ignoreScrollableAncestors = false } = params
    this.swipeFromScrollable = false
    const touchLike = isTouchLikeEvent(event)
    const target = this.getTargetAtPoint(position, event)

    const element = params.getElement()
    const doc = ownerDocument(element)
    const body = doc.body

    const scrollableTarget =
      touchLike && body ? this.findGestureScrollableTouchTarget(target, body) : null
    const ignoreScrollableTarget = startOptions?.ignoreScrollableTarget ?? false
    if (scrollableTarget && !ignoreScrollableTarget) {
      return false
    }
    this.swipeFromScrollable = Boolean(scrollableTarget && ignoreScrollableTarget)

    const isInteractiveElement = closest(target, DEFAULT_SWIPE_IGNORE_SELECTOR)
    if (isInteractiveElement && (!touchLike || ignoreSelectorWhenTouch)) {
      return false
    }

    if (ignoreScrollableAncestors && element && target) {
      const ignoreAncestors = startOptions?.ignoreScrollableAncestors ?? false
      if (!ignoreAncestors && findScrollableAncestor(target, element, this.scrollAxis) != null) {
        return false
      }
    }

    this.cancelledSwipe = false
    this.intendedSwipeDirection = undefined
    this.maxSwipeDisplacement = 0

    this.dragStartPos = position
    this.swipeStartTime = getValidTimeStamp(timeStamp)
    this.clearVelocity()
    this.swipeCancelBaseline = position
    this.lastMovePos = position
    this.swipeThreshold = this.swipeThresholdDefault
    this.swipeThresholdFunction =
      typeof params.swipeThreshold === 'function' ? params.swipeThreshold : null

    if (element) {
      this.elementSize = { width: element.offsetWidth, height: element.offsetHeight }
      this.resolveSwipeThreshold(this.primaryDirection)
      const transform = getElementTransform(element)

      this.initialTransform = transform
      this.dragOffset = { x: transform.x, y: transform.y }
      this.recordSample({ x: transform.x, y: transform.y }, this.swipeStartTime)

      if (!isTouchEvent(event)) {
        safelyChangePointerCapture(element, event.pointerId, 'setPointerCapture')
      }
    }

    params.onSwipeStart?.(event)

    this.setSwiping(true)
    this.isFirstPointerMove = true
    this.updateSwipeProgress(0)
    this.syncDragStyles(true)

    return true
  }

  private resetPendingSwipeState() {
    this.clearPendingSwipeStartState()
    this.swipeFromScrollable = false
    this.lastMovePos = null
  }

  private clearPendingSwipeStartState() {
    this.pendingSwipe = false
    this.pendingSwipeStartPos = null
  }

  private cancelSwipeInteraction(event: PointerEvent) {
    this.resetPendingSwipeState()

    if (!this.state.swiping) {
      return
    }

    this.setSwiping(false)

    this.dragOffset = { x: this.initialTransform.x, y: this.initialTransform.y }
    this.setState({ swipeDirection: undefined })
    this.sawPrimaryButtonsOnMove = false
    this.syncDragStyles(false)

    const element = this.getParams().getElement()
    if (element) {
      safelyChangePointerCapture(element, event.pointerId, 'releasePointerCapture')
    }

    this.updateSwipeProgress(0, { deltaX: 0, deltaY: 0, direction: undefined })

    this.getParams().onCancel?.(event)
  }

  handleStart = (input: SwipeDismissInput) => {
    const params = this.getParams()
    if (!params.enabled) {
      return
    }

    const { event } = input
    if (event.defaultPrevented) {
      return
    }

    if (!isTouchEvent(event) && event.button !== 0) {
      return
    }

    const startPos = getPrimaryPointerPosition(event)
    if (!startPos) {
      return
    }

    this.pendingSwipe = true
    this.pendingSwipeStartPos = startPos
    this.swipeFromScrollable = false
    this.sawPrimaryButtonsOnMove = !isTouchEvent(event)

    const allowedToStart = params.canStart
      ? params.canStart(startPos, { nativeEvent: event, direction: this.primaryDirection })
      : true
    if (!allowedToStart) {
      return
    }

    if (this.startSwipeAtPosition(event, input.timeStamp ?? event.timeStamp, startPos)) {
      this.clearPendingSwipeStartState()
    }
  }

  private handleMoveCore(input: SwipeDismissInput, position: SwipePoint, movement: SwipePoint) {
    const params = this.getParams()
    const { event } = input
    if (!params.enabled || !this.state.swiping) {
      return
    }

    const { trackDrag = true } = params
    const allowance = getSwipeAllowance(params.directions)
    const hasHorizontal = allowance.left || allowance.right
    const hasVertical = allowance.up || allowance.down
    const timeStamp = input.timeStamp ?? event.timeStamp

    const target = getTarget(event) as HTMLElement | null
    if (isTouchLikeEvent(event) && !this.swipeFromScrollable) {
      if (this.findGestureScrollableTouchTarget(target, input.currentTarget)) {
        return
      }
    }

    if (!isTouchEvent(event)) {
      // Prevent text selection on Safari
      event.preventDefault()
    }

    if (this.isFirstPointerMove) {
      this.isFirstPointerMove = false
      // Reset the drag origin to the first move's position to absorb the gap between the press and
      // the first move event — notably on iOS touch, where the first `touchmove` arrives already
      // offset from the `touchstart` — which would otherwise make the dragged element jump. This
      // only matters when an element follows the pointer; when `trackDrag` is false (e.g. the
      // swipe-area, which only opens the drawer) keep the original press position so a quick flick
      // still registers: on a low-refresh-rate display the whole travel can land in this single
      // first move, and discarding it would drop the gesture.
      if (trackDrag) {
        this.dragStartPos = position
        const moveTime = getValidTimeStamp(timeStamp)
        if (moveTime !== null) {
          this.swipeStartTime = moveTime
        }
        this.velocityState.lastSample = null
        this.velocityState.hasStationarySample = false
      }
    }

    this.swipeCancelBaseline = updateSwipeCancelBaseline(
      this.swipeCancelBaseline,
      position,
      movement,
    )

    const deltaX = position.x - this.dragStartPos.x
    const deltaY = position.y - this.dragStartPos.y
    const cancelDeltaY = position.y - this.swipeCancelBaseline.y
    const cancelDeltaX = position.x - this.swipeCancelBaseline.x

    if (!this.intendedSwipeDirection) {
      const candidate = getCandidateSwipeDirection(deltaX, deltaY)
      if (allowance[candidate]) {
        this.intendedSwipeDirection = candidate
        this.maxSwipeDisplacement = getDisplacement(candidate, deltaX, deltaY)
        this.setState({ swipeDirection: candidate })
        this.resolveSwipeThreshold(candidate)
      }
    } else {
      const direction = this.intendedSwipeDirection
      const currentDisplacement = getDisplacement(direction, cancelDeltaX, cancelDeltaY)
      if (currentDisplacement > this.swipeThreshold) {
        this.cancelledSwipe = false
        this.setState({ swipeDirection: direction })
      } else if (
        !(allowance.left && allowance.right) &&
        !(allowance.up && allowance.down) &&
        this.maxSwipeDisplacement - currentDisplacement >= REVERSE_CANCEL_THRESHOLD
      ) {
        // Mark that a change-of-mind has occurred
        this.cancelledSwipe = true
      }
    }

    const dampedDelta = applyDirectionalDamping(deltaX, deltaY, allowance)
    let newOffsetX = this.initialTransform.x
    let newOffsetY = this.initialTransform.y

    if (hasHorizontal) {
      newOffsetX += dampedDelta.x
    }
    if (hasVertical) {
      newOffsetY += dampedDelta.y
    }

    // Only rewrite drag styles when the drag offset actually changed. `syncDragStyles` writes the
    // raw (undamped) frozen transform and movement vars, relying on the consumer's `onProgress`
    // to overwrite them with damped styles — but `updateSwipeProgress` dedupes unchanged
    // deltas and skips `onProgress`. A move that doesn't change the offset (e.g. the cursor
    // pinned at a screen edge during an off-screen drag, jittering only on the ignored axis)
    // would otherwise reinstate the raw styles with no correction, jumping the element to the
    // undamped position.
    const previousOffset = this.dragOffset
    const offsetChanged = newOffsetX !== previousOffset.x || newOffsetY !== previousOffset.y

    this.dragOffset = { x: newOffsetX, y: newOffsetY }
    if (offsetChanged) {
      this.syncDragStyles(true)
    }
    this.recordSample({ x: newOffsetX, y: newOffsetY }, getValidTimeStamp(timeStamp))
    const dragDeltaX = newOffsetX - this.initialTransform.x
    const dragDeltaY = newOffsetY - this.initialTransform.y
    const progressDetails: SwipeProgressDetails = {
      deltaX: dragDeltaX,
      deltaY: dragDeltaY,
      direction: this.intendedSwipeDirection,
    }

    const progress = getSwipeProgress(
      this.primaryDirection ?? this.intendedSwipeDirection,
      dragDeltaX,
      dragDeltaY,
      this.elementSize,
      this.initialTransform.scale,
    )

    this.updateSwipeProgress(progress, progressDetails)
  }

  handleEnd = (input: SwipeDismissInput) => {
    const params = this.getParams()
    if (!params.enabled) {
      return
    }

    const { event } = input
    const resolvedDragOffset = this.dragOffset
    const resolvedInitialTransform = this.initialTransform
    const releaseDeltaX = resolvedDragOffset.x - resolvedInitialTransform.x
    const releaseDeltaY = resolvedDragOffset.y - resolvedInitialTransform.y
    const progressDetails: SwipeProgressDetails = {
      deltaX: releaseDeltaX,
      deltaY: releaseDeltaY,
      direction: this.intendedSwipeDirection,
    }

    if (!this.state.swiping) {
      this.resetPendingSwipeState()
      this.updateSwipeProgress(0, progressDetails)
      return
    }

    this.setSwiping(false)
    this.resetPendingSwipeState()
    this.sawPrimaryButtonsOnMove = false

    const element = params.getElement()
    if (element && !isTouchEvent(event)) {
      safelyChangePointerCapture(element, event.pointerId, 'releasePointerCapture')
    }

    const deltaX = releaseDeltaX
    const deltaY = releaseDeltaY
    const velocity = getSwipeReleaseVelocity({
      startTime: this.swipeStartTime,
      endTime: getValidTimeStamp(input.timeStamp ?? event.timeStamp),
      deltaX,
      deltaY,
      dragOffset: resolvedDragOffset,
      lastSample: this.velocityState.lastSample,
      lastVelocity: this.velocityState.velocity,
    })

    const releaseDecision = params.onRelease?.({
      event,
      direction: this.intendedSwipeDirection,
      deltaX,
      deltaY,
      ...velocity,
    })
    const hasReleaseDecision = typeof releaseDecision === 'boolean'

    if (this.cancelledSwipe && !hasReleaseDecision) {
      this.dragOffset = { x: resolvedInitialTransform.x, y: resolvedInitialTransform.y }
      this.setState({ swipeDirection: undefined })
      this.syncDragStyles(false)
      this.updateSwipeProgress(0, progressDetails)
      return
    }

    let shouldClose = false
    let dismissDirection: SwipeDirection | undefined

    if (hasReleaseDecision) {
      shouldClose = releaseDecision
      dismissDirection = this.intendedSwipeDirection ?? this.primaryDirection
    } else {
      dismissDirection = pickDismissDirection(
        params.directions,
        deltaX,
        deltaY,
        this.swipeThreshold,
      )
      shouldClose = dismissDirection !== undefined
    }

    if (shouldClose && dismissDirection) {
      this.setState({ swipeDirection: dismissDirection, dragDismissed: true })
      this.syncDragStyles(false)
      params.onDismiss?.(event, { direction: dismissDirection })
    } else {
      this.dragOffset = { x: resolvedInitialTransform.x, y: resolvedInitialTransform.y }
      this.setState({ swipeDirection: undefined })
      this.syncDragStyles(false)
      this.updateSwipeProgress(0, progressDetails)
    }
  }

  handleMove = (input: SwipeDismissInput) => {
    const params = this.getParams()
    const { event } = input
    const currentPos = getPrimaryPointerPosition(event)
    if (!currentPos) {
      return
    }

    let endAfterMove = false

    if (!isTouchEvent(event)) {
      const hasPrimaryButton = hasPrimaryMouseButton(event.buttons)
      if (hasPrimaryButton) {
        this.sawPrimaryButtonsOnMove = true
      }

      // Cancel the swipe if a non-primary button takes over the interaction.
      // This handles cases where a right-click interrupts dragging.
      if (event.buttons !== 0 && !hasPrimaryButton) {
        this.cancelSwipeInteraction(event)
        return
      }

      // A `buttons: 0` pointermove means the primary button was already released, so the gesture is
      // over even if no pointerup reached us. On fast trackpad flicks this trailing move is
      // dispatched just before pointerup; treat it as the release (mirroring touchend) instead of
      // cancelling and snapping the element back.
      if (event.buttons === 0 && this.sawPrimaryButtonsOnMove) {
        if (!this.state.swiping) {
          // The gesture never activated — discard it.
          this.handleEnd(input)
          return
        }
        // This release move can itself carry the threshold-crossing displacement (and the peak
        // release velocity), so let it flow through `handleMoveCore` below to update the drag
        // offset / velocity sample, then commit the release afterwards.
        endAfterMove = true
      }
    }

    if (!this.state.swiping && this.pendingSwipe) {
      if (!isTouchLikeEvent(event) && event.defaultPrevented) {
        this.resetPendingSwipeState()
        return
      }

      const allowedToStart = params.canStart
        ? params.canStart(currentPos, { nativeEvent: event, direction: this.primaryDirection })
        : true

      if (allowedToStart) {
        const pendingStartPos = this.pendingSwipeStartPos
        let ignoreScrollableOnStart = false
        if (isTouchLikeEvent(event)) {
          const element = params.getElement()
          if (pendingStartPos && element) {
            const target = this.getTargetAtPoint(currentPos, event)
            const doc = ownerDocument(element)
            const body = doc.body
            const scrollTarget = body ? this.findGestureScrollableTouchTarget(target, body) : null

            if (
              scrollTarget &&
              (contains(element, scrollTarget) || contains(scrollTarget, element))
            ) {
              const deltaX = currentPos.x - pendingStartPos.x
              const deltaY = currentPos.y - pendingStartPos.y
              const canSwipeFromEdge = canSwipeFromScrollEdge(
                scrollTarget,
                deltaX,
                deltaY,
                getSwipeAllowance(params.directions),
              )

              if (canSwipeFromEdge === false) {
                return
              }

              if (canSwipeFromEdge === true) {
                ignoreScrollableOnStart = true
              }
            }
          }
        }

        const started = this.startSwipeAtPosition(
          event,
          input.timeStamp ?? event.timeStamp,
          currentPos,
          {
            ignoreScrollableTarget: ignoreScrollableOnStart,
            ignoreScrollableAncestors: ignoreScrollableOnStart,
          },
        )
        if (started) {
          if (pendingStartPos && ignoreScrollableOnStart) {
            // Preserve displacement between touchstart and the move that activates swipe from
            // a scroll-edge so quick flicks can dismiss.
            this.clearPendingSwipeStartState()
            this.dragStartPos = pendingStartPos
            this.swipeCancelBaseline = pendingStartPos
            this.lastMovePos = pendingStartPos
            this.isFirstPointerMove = false
          } else {
            // Start from the current in-bounds position without dropping follow-up move
            // displacement; this avoids jumps when entering from outside the element while
            // keeping swipe tracking responsive on the next move.
            this.clearPendingSwipeStartState()
            this.swipeFromScrollable = false
          }
        }
      }
    }

    const previousPos = this.lastMovePos
    const movement =
      previousPos === null
        ? { x: 0, y: 0 }
        : { x: currentPos.x - previousPos.x, y: currentPos.y - previousPos.y }

    this.lastMovePos = currentPos
    this.handleMoveCore(input, currentPos, movement)

    // `endAfterMove` is only set in the non-touch branch above.
    if (endAfterMove) {
      this.handleEnd(input)
    }
  }

  /**
   * Feeds a native touchmove into the swipe pipeline. Used by consumers that claim the gesture
   * in a capture-phase listener and stop it from reaching the adapter's delegated touch handlers.
   */
  moveNative = (nativeEvent: TouchEvent, currentTarget: HTMLElement) => {
    this.handleMove({ event: nativeEvent, currentTarget })
  }

  /**
   * The inline styles of the drag, as `style` entries: the transform while swiping and the movement
   * variables. Read it while rendering; it reflects the gesture as of the last event.
   */
  getDragStyles(): Record<string, string | undefined> {
    const { movementCssVars } = this.getParams()
    // Read the swiping flag the controller writes with, matching `syncDragStyles`. Otherwise a
    // render that commits before the adapter's state flushes strips the transform it just wrote,
    // flashing the popup to its resting position for a frame.
    const swiping = this.state.swiping
    const deltaX = this.dragOffset.x - this.initialTransform.x
    const deltaY = this.dragOffset.y - this.initialTransform.y

    if (!swiping && deltaX === 0 && deltaY === 0 && !this.state.dragDismissed) {
      return {
        [movementCssVars.x]: '0px',
        [movementCssVars.y]: '0px',
      }
    }

    return {
      transition: swiping ? 'none' : undefined,
      // While swiping, freeze the element at its current visual transform so it doesn't snap to the
      // end position.
      transform: swiping
        ? getDragTransform(this.dragOffset, this.initialTransform.scale)
        : undefined,
      [movementCssVars.x]: `${deltaX}px`,
      [movementCssVars.y]: `${deltaY}px`,
    }
  }
}
