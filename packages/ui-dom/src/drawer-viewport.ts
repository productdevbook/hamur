import {
  createChangeEventDetails,
  DRAWER_MIN_SWIPE_THRESHOLD,
  getBaseSwipeThreshold,
  getDisplacement,
  getDrawerReleaseDecision,
  getDrawerSnapReleaseDecision,
  getDrawerSwipeDirections,
  getSnapPointProgress,
  getSnapPointRange,
  getSnapPointSwipeMovement,
  getSwipeReleaseScalar,
  REASONS,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  DrawerSnapPoint,
  ResolvedDrawerSnapPoint,
  SwipeDirection,
} from '@hamur/ui-core'
import { isElement } from '@floating-ui/utils/dom'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { clamp } from '@hamur/ui-utils/clamp'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  canSwipeFromScrollEdgeOnMove,
  createDrawerTouchScrollState,
  getPopupSwipeSize,
  hasScrollableContentOnAxis,
  isDrawerContentTarget,
  isEventOnRangeInput,
  isSwipeIgnoredForTouch,
  isSwipeIgnoredTarget,
  shouldYieldTouchMove,
  updateTouchScrollPosition,
} from './drawer-touch'
import type { DrawerTouchScrollState } from './drawer-touch'
import { Frame } from './popups/timeout'
import { getElementAtPoint } from './scrollable'
import type { ScrollAxis } from './scrollable'
import { SwipeDismissController } from './swipe-dismiss'
import type {
  SwipeDismissInput,
  SwipeDismissProgressDetails,
  SwipeDismissState,
} from './swipe-dismiss'
import { clearSelectionWithin, shouldIgnoreSwipeForTextSelection } from './swipe-selection'

const SWIPE_MOVEMENT_X = '--drawer-swipe-movement-x'
const SWIPE_MOVEMENT_Y = '--drawer-swipe-movement-y'
const SWIPE_PROGRESS = '--drawer-swipe-progress'
const DRAWER_HEIGHT = '--drawer-height'
const SWIPE_DISMISS_ATTRIBUTE = 'data-swipe-dismiss'
const SWIPING_ATTRIBUTE = 'data-swiping'
const ENDING_STYLE_ATTRIBUTE = 'data-ending-style'

/** The drawer's virtual keyboard provider, which observes the viewport's touches. */
export interface DrawerViewportVirtualKeyboard {
  onTouchStart(event: TouchEvent): void
  onTouchMove(event: TouchEvent): void
  onTouchEnd(event: TouchEvent): void
  onTouchCancel(): void
}

/** What the viewport reads of the dialog store the drawer is built on. */
export interface DrawerViewportStore {
  context: {
    popupRef: { current: HTMLElement | null }
    backdropRef: { current: HTMLElement | null }
  }
  select(key: 'open'): unknown
  // Each store types its reasons; the viewport passes `swipe`, as upstream does through a cast.
  setOpen(open: boolean, eventDetails: ChangeEventDetails): void
}

/** Read on every call, so the adapter fills it the way it reads its rendered values. */
export interface DrawerViewportParams {
  open: boolean
  mounted: boolean
  nested: boolean
  /** Whether a nested drawer is open (`nestedOpenDrawerCount > 0`). */
  nestedDrawerOpen: boolean
  /** The store's `viewportElement`; the touch move listener's root, then `popupElement`. */
  viewportElement: HTMLElement | null
  /** The store's `popupElement`. */
  popupElement: HTMLElement | null
  /** The root's swipe direction. */
  swipeDirection: SwipeDirection
  snapToSequentialPoints: boolean
  /** The height of the frontmost drawer, which the backdrop follows during a swipe. */
  frontmostHeight: number
  notifyParentSwipingChange?: ((swiping: boolean) => void) | undefined
  notifyParentSwipeProgressChange?: ((progress: number) => void) | undefined
  /** Whether `Drawer.SwipeArea` is driving the open (the root's `swipeAreaActiveRef`). */
  swipeAreaActive: boolean
  snapPoints: readonly DrawerSnapPoint[] | undefined
  resolvedSnapPoints: readonly ResolvedDrawerSnapPoint[]
  activeSnapPoint: DrawerSnapPoint | null | undefined
  activeSnapPointOffset: number | null
  popupHeight: number
  setActiveSnapPoint(
    snapPoint: DrawerSnapPoint | null,
    eventDetails: ChangeEventDetails<'swipe'>,
  ): void
  /** The provider's visual state store, when inside `Drawer.Provider`. */
  visualStateStore?: { set(patch: { swipeProgress: number; frontmostHeight: number }): void }
  virtualKeyboard?: DrawerViewportVirtualKeyboard | undefined
  /**
   * Writes the release strength the viewport context exposes. `sync` is true on a release: the
   * popup must render it before its exit transition starts (React's `flushSync`).
   */
  setSwipeRelease(value: number | null, sync: boolean): void
  /** Called when the swipe's `swiping`, `swipeDirection` or `dragDismissed` changed. */
  onSwipeStateChange(state: SwipeDismissState): void
}

function setBackdropSwipingAttribute(backdropElement: HTMLElement | null, swiping: boolean) {
  backdropElement?.toggleAttribute(SWIPING_ATTRIBUTE, swiping)
}

function getScrollAxis(swipeDirection: SwipeDirection): ScrollAxis {
  return swipeDirection === 'left' || swipeDirection === 'right' ? 'horizontal' : 'vertical'
}

function isTouchLike(event: PointerEvent | TouchEvent) {
  return 'touches' in event || event.pointerType === 'touch'
}

/**
 * The drawer viewport's swipe logic (upstream's `DrawerViewport`): the swipe-to-dismiss gesture on
 * the popup, the snap point release, the touch arbitration with scroll containers (a native
 * `touchmove` listener on the document), the swipe progress the backdrop, the provider and a
 * parent drawer follow, and the controlled dismiss check. The adapter feeds it the viewport's
 * pointer and touch events and calls the `sync*` methods from its effects; it keeps the reading
 * of its reactive values (in `getParams()`) and the writes its framework needs.
 */
export class DrawerViewportController {
  private readonly swipe: SwipeDismissController
  private readonly controlledDismissFrame = new Frame()

  private pendingSwipeCloseSnapPoint: DrawerSnapPoint | null | undefined = undefined
  private swiping = false
  private nestedSwipeActive = false
  private lastPointerType = ''
  private ignoreNextTouchStartFromPen = false
  private ignoreTouchSwipe = false
  private touchScrollState: DrawerTouchScrollState | null = null
  private lastSwipingBackdrop: HTMLElement | null = null

  constructor(
    private readonly getParams: () => DrawerViewportParams,
    private readonly store: DrawerViewportStore,
  ) {
    this.swipe = new SwipeDismissController(() => {
      const params = this.getParams()
      return {
        enabled: params.mounted && !params.nestedDrawerOpen,
        directions: getDrawerSwipeDirections(
          params.swipeDirection,
          Boolean(params.snapPoints && params.snapPoints.length > 0),
        ),
        getElement: () => this.store.context.popupRef.current,
        ignoreSelectorWhenTouch: false,
        ignoreScrollableAncestors: true,
        movementCssVars: { x: SWIPE_MOVEMENT_X, y: SWIPE_MOVEMENT_Y },
        onSwipeStart: this.handleSwipeStart,
        onSwipingChange: this.handleSwipingChange,
        swipeThreshold: ({ element, direction }) =>
          getBaseSwipeThreshold(getPopupSwipeSize(element, direction)),
        canStart: this.canStartSwipe,
        onProgress: this.handleSwipeProgress,
        onRelease: this.handleSwipeRelease,
        onDismiss: this.handleSwipeDismiss,
        onStateChange: params.onSwipeStateChange,
      }
    })
  }

  dispose = () => {
    this.controlledDismissFrame.cancel()
    this.swipe.dispose()
  }

  /** The swipe's `swiping`, `swipeDirection` and `dragDismissed`. */
  getSwipeState(): SwipeDismissState {
    return this.swipe.getState()
  }

  /** The popup's styles of the drag in progress. */
  getDragStyles(): Record<string, string | undefined> {
    return this.swipe.getDragStyles()
  }

  resetSwipe = () => {
    this.swipe.reset()
  }

  setSwipeDismissed = (dismissed: boolean) => {
    this.store.context.popupRef.current?.toggleAttribute(SWIPE_DISMISS_ATTRIBUTE, dismissed)
    this.store.context.backdropRef.current?.toggleAttribute(SWIPE_DISMISS_ATTRIBUTE, dismissed)
  }

  private clearSwipeRelease() {
    this.setSwipeDismissed(false)
    this.store.context.popupRef.current?.removeAttribute(ENDING_STYLE_ATTRIBUTE)
    this.getParams().setSwipeRelease(null, false)
  }

  private finishNestedSwipe() {
    if (!this.nestedSwipeActive) {
      return
    }

    this.nestedSwipeActive = false
    this.getParams().notifyParentSwipingChange?.(false)
  }

  private getSnapPointRange(params: DrawerViewportParams) {
    return getSnapPointRange(params.snapPoints, params.resolvedSnapPoints, params.swipeDirection)
  }

  private getSnapPointProgress(params: DrawerViewportParams) {
    const range = this.getSnapPointRange(params)
    if (!range || params.activeSnapPointOffset === null) {
      return null
    }

    return getSnapPointProgress(params.activeSnapPointOffset, range)
  }

  private applySwipeProgress(
    resolvedProgress: number,
    shouldTrackProgress: boolean,
    notifyParent: boolean,
  ) {
    const params = this.getParams()
    const { open, frontmostHeight } = params
    const isActive = open && !params.nested && shouldTrackProgress
    const swipeProgress = isActive ? resolvedProgress : 0
    const nestedSwipeProgress = open && shouldTrackProgress ? resolvedProgress : 0

    if (notifyParent && params.notifyParentSwipeProgressChange) {
      params.notifyParentSwipeProgressChange(nestedSwipeProgress)

      if (nestedSwipeProgress <= 0) {
        this.finishNestedSwipe()
      }
    }

    params.visualStateStore?.set({
      swipeProgress,
      frontmostHeight: swipeProgress > 0 ? frontmostHeight : 0,
    })

    const backdropElement = this.store.context.backdropRef.current
    if (!backdropElement) {
      return
    }

    const showProgress = isActive && swipeProgress > 0
    backdropElement.style.setProperty(SWIPE_PROGRESS, showProgress ? `${swipeProgress}` : '0')
    if (showProgress && frontmostHeight > 0) {
      backdropElement.style.setProperty(DRAWER_HEIGHT, `${frontmostHeight}px`)
    } else {
      backdropElement.style.removeProperty(DRAWER_HEIGHT)
    }
  }

  private updateNestedSwipeActive(details?: SwipeDismissProgressDetails) {
    if (this.nestedSwipeActive || !details) {
      return
    }

    const params = this.getParams()
    const direction = details.direction ?? params.swipeDirection
    const delta = getDisplacement(direction, details.deltaX, details.deltaY)
    if (Math.abs(delta) < DRAWER_MIN_SWIPE_THRESHOLD) {
      return
    }

    this.nestedSwipeActive = true
    params.notifyParentSwipingChange?.(true)
  }

  private handleSwipeStart = (event: PointerEvent | TouchEvent) => {
    if (isTouchLike(event)) {
      return
    }

    clearSelectionWithin(this.store.context.popupRef.current)
  }

  private handleSwipingChange = (swiping: boolean) => {
    this.swiping = swiping
    const backdropElement = this.store.context.backdropRef.current
    this.lastSwipingBackdrop = backdropElement ?? this.lastSwipingBackdrop
    setBackdropSwipingAttribute(backdropElement, swiping)

    if (!swiping && !this.getParams().notifyParentSwipeProgressChange) {
      this.finishNestedSwipe()
    }
  }

  private canStartSwipe = (
    position: { x: number; y: number },
    details: { nativeEvent: PointerEvent | TouchEvent },
  ) => {
    const popupElement = this.store.context.popupRef.current
    if (!popupElement) {
      return false
    }

    const touchLike = isTouchLike(details.nativeEvent)
    const touchState = touchLike ? this.touchScrollState : null

    const doc = popupElement.ownerDocument
    const elementAtPoint = getElementAtPoint(popupElement.getRootNode(), position.x, position.y)
    // Activation can be deferred until after a touch that started inside has left the popup.
    if (!touchState?.startedInPopup && !contains(popupElement, elementAtPoint)) {
      return false
    }

    if (touchLike && shouldIgnoreSwipeForTextSelection(doc, popupElement)) {
      return false
    }

    // Over a cross-axis gesture target, stay pending until the drawer axis wins the gesture.
    // Starting on touchstart would leave the drawer swiping (and settling on release) while the
    // cross-axis target handles the drag.
    if (
      touchState?.hasCrossAxisGestureTarget &&
      !touchState.drawerAxisAttributed &&
      touchState.allowSwipe !== true
    ) {
      return false
    }

    return true
  }

  private handleSwipeProgress = (progress: number, details?: SwipeDismissProgressDetails) => {
    const swiping = this.swiping

    if (swiping) {
      this.updateNestedSwipeActive(details)
    }

    const params = this.getParams()
    const { snapPoints, activeSnapPointOffset, popupHeight } = params
    const hasSnapPoints = Boolean(snapPoints && snapPoints.length > 0)
    if (swiping && params.swipeDirection === 'down' && hasSnapPoints && details) {
      const popupElement = this.store.context.popupRef.current
      if (popupElement) {
        popupElement.style.removeProperty('transform')
        popupElement.style.setProperty(
          SWIPE_MOVEMENT_Y,
          `${getSnapPointSwipeMovement(activeSnapPointOffset ?? 0, details.deltaY)}px`,
        )
      }
    }

    let resolvedProgress = progress
    const snapPointRange = this.getSnapPointRange(params)
    if (snapPointRange && popupHeight > 0) {
      const baseOffset = activeSnapPointOffset ?? snapPointRange.minOffset
      const offsetToProgress = (nextOffset: number) =>
        clamp((nextOffset - snapPointRange.minOffset) / snapPointRange.range, 0, 1)
      const snapPointProgress = this.getSnapPointProgress(params)

      // Outside a drag the hook still reports the last drag deltas, both after a release and
      // on a gesture that never started (e.g. a press inside `Drawer.Content`). Recomputing
      // from them would re-apply drag progress to a drawer that rests on its snap point.
      if (swiping && details && Number.isFinite(details.deltaY)) {
        const delta = getDisplacement(params.swipeDirection, details.deltaX, details.deltaY)
        resolvedProgress = offsetToProgress(clamp(baseOffset + delta, 0, popupHeight))
      } else if (snapPointProgress !== null) {
        resolvedProgress = snapPointProgress
      }
    }

    // A parent drawer follows an active drag only, so drop it back to zero once the drag ends.
    if (!swiping) {
      params.notifyParentSwipeProgressChange?.(0)
      this.finishNestedSwipe()
    }

    this.applySwipeProgress(resolvedProgress, true, swiping)
  }

  private handleSwipeRelease = ({
    event,
    deltaX,
    deltaY,
    direction,
    velocityX,
    velocityY,
    releaseVelocityX,
    releaseVelocityY,
  }: {
    event: PointerEvent | TouchEvent
    direction: SwipeDirection | undefined
    deltaX: number
    deltaY: number
    velocityX: number
    velocityY: number
    releaseVelocityX: number
    releaseVelocityY: number
  }): boolean | undefined => {
    const popupElement = this.store.context.popupRef.current
    if (!popupElement) {
      this.clearSwipeRelease()
      return undefined
    }
    const releasePopupElement = popupElement
    const params = this.getParams()
    const {
      snapPoints,
      swipeDirection,
      activeSnapPoint,
      activeSnapPointOffset,
      popupHeight,
      resolvedSnapPoints,
    } = params

    const startSwipeRelease = (resolvedDirection: SwipeDirection) => {
      // Start ending transition styles earlier and synchronously to prevent a period where
      // the popup appears stuck on release before the actual closing animation starts.
      this.finishNestedSwipe()
      this.setSwipeDismissed(true)

      releasePopupElement.style.removeProperty('transition')
      releasePopupElement.setAttribute(ENDING_STYLE_ATTRIBUTE, '')
      // The snap point base offset shifts the popup along the dismiss direction for both
      // `down` (+offset) and `up` (-offset), so it always adds to the directional translation.
      const snapPointBaseOffset =
        (resolvedDirection === 'down' || resolvedDirection === 'up') &&
        snapPoints &&
        snapPoints.length > 0
          ? (activeSnapPointOffset ?? 0)
          : 0
      params.setSwipeRelease(
        getSwipeReleaseScalar({
          size: getPopupSwipeSize(releasePopupElement, resolvedDirection),
          direction: resolvedDirection,
          snapPointBaseOffset,
          deltaX,
          deltaY,
          velocityX,
          velocityY,
          releaseVelocityX,
          releaseVelocityY,
        }),
        true,
      )
    }

    if (!snapPoints || snapPoints.length === 0) {
      if (!direction) {
        this.clearSwipeRelease()
        return undefined
      }

      const decision = getDrawerReleaseDecision({
        direction,
        deltaX,
        deltaY,
        velocityX,
        velocityY,
        popupSize: getPopupSwipeSize(releasePopupElement, direction),
      })
      if (decision === 'cancel') {
        this.clearSwipeRelease()
        return false
      }

      if (decision === 'close') {
        startSwipeRelease(direction)
        return true
      }

      this.clearSwipeRelease()
      return false
    }

    if (swipeDirection !== 'down' && swipeDirection !== 'up') {
      this.clearSwipeRelease()
      return undefined
    }

    if (!popupHeight) {
      this.clearSwipeRelease()
      return false
    }

    if (resolvedSnapPoints.length === 0) {
      this.clearSwipeRelease()
      return undefined
    }

    const decision = getDrawerSnapReleaseDecision({
      swipeDirection,
      deltaY,
      velocityY,
      releaseVelocityY,
      activeSnapPointOffset,
      popupHeight,
      resolvedSnapPoints: resolvedSnapPoints as ResolvedDrawerSnapPoint[],
      snapToSequentialPoints: params.snapToSequentialPoints,
    })
    const snapPointEventDetails = createChangeEventDetails(REASONS.swipe, event)

    const settleInPlace = () => {
      // Reset nested swipe state now: the hook's trailing progress update is deduped
      // when the drag never produced dismissal progress, so it may not fire.
      this.applySwipeProgress(0, true, true)
      this.clearSwipeRelease()
      return false
    }

    const settleOnSnapPoint = (snapPoint: ResolvedDrawerSnapPoint) => {
      params.setActiveSnapPoint(snapPoint.value, snapPointEventDetails)
      return settleInPlace()
    }

    const closeFromSnapPoints = (fallbackSnapPoint: ResolvedDrawerSnapPoint) => {
      // An unattributed gesture (e.g. a mostly horizontal flick) may settle on a snap
      // point but must not dismiss: the swipe controller drops a directionless dismissal,
      // stranding the popup visually closed while `open` stays `true`.
      if (!direction) {
        return settleOnSnapPoint(fallbackSnapPoint)
      }
      params.setActiveSnapPoint(null, snapPointEventDetails)
      if (snapPointEventDetails.isCanceled) {
        // A canceled null snap point rejects dismissal before exit styles start.
        return settleInPlace()
      }
      this.pendingSwipeCloseSnapPoint = activeSnapPoint
      startSwipeRelease(swipeDirection)
      return true
    }

    return decision.type === 'close'
      ? closeFromSnapPoints(decision.fallback)
      : settleOnSnapPoint(decision.snapPoint)
  }

  private restorePendingSnapPoint(event: PointerEvent | TouchEvent) {
    const pendingSnapPoint = this.pendingSwipeCloseSnapPoint
    if (pendingSnapPoint !== undefined) {
      this.getParams().setActiveSnapPoint(
        pendingSnapPoint,
        createChangeEventDetails(REASONS.swipe, event),
      )
    }
    this.pendingSwipeCloseSnapPoint = undefined
  }

  private handleSwipeDismiss = (event: PointerEvent | TouchEvent) => {
    this.getParams().visualStateStore?.set({ swipeProgress: 0, frontmostHeight: 0 })

    const backdropElement = this.store.context.backdropRef.current
    if (backdropElement) {
      backdropElement.style.setProperty(SWIPE_PROGRESS, '0')
      backdropElement.style.removeProperty(DRAWER_HEIGHT)
    }

    const dismissEventDetails = createChangeEventDetails(REASONS.swipe, event)
    this.store.setOpen(false, dismissEventDetails)

    if (dismissEventDetails.isCanceled) {
      this.restorePendingSnapPoint(event)
      this.swipe.reset()
      this.clearSwipeRelease()
      return
    }

    // In controlled mode, the effective open state may not have changed yet (`openProp` takes
    // precedence over `state.open`). Proceed optimistically with the dismiss animation, then
    // check on the next frame whether the parent accepted or rejected the close.
    // Note: if `onOpenChange` is asynchronous (e.g., closes the drawer after a network call),
    // the frame check will see open === true, revert the animation, and the drawer will close
    // without animation when the parent eventually sets open={false}.
    if (this.store.select('open')) {
      const savedEvent = event
      this.controlledDismissFrame.request(() => {
        if (this.store.select('open')) {
          // Parent rejected: revert animation and restore snap point.
          this.restorePendingSnapPoint(savedEvent)
          this.clearSwipeRelease()
          this.swipe.reset()
        } else {
          // Parent accepted: clean up.
          this.pendingSwipeCloseSnapPoint = undefined
        }
      })
      return
    }

    this.pendingSwipeCloseSnapPoint = undefined
    this.setSwipeDismissed(true)
  }

  /**
   * Adds the document's `touchmove` listener while the drawer is open and mounted, and returns
   * its removal. Call it from an effect on `mounted`, `nestedDrawerOpen`, `open`, the popup and
   * viewport elements, the swipe direction and the virtual keyboard; the values it reads are
   * held until the effect runs again.
   */
  syncTouchMoveListener(): (() => void) | undefined {
    const params = this.getParams()
    const rootElement = params.viewportElement ?? params.popupElement
    // A non-passive document listener makes all touch scrolling wait on the main thread.
    if (!rootElement || !params.open || !params.mounted) {
      return undefined
    }

    const resolvedRootElement: HTMLElement = rootElement
    const { swipeDirection, nestedDrawerOpen, virtualKeyboard } = params
    const scrollAxis = getScrollAxis(swipeDirection)
    const isVerticalScrollAxis = scrollAxis === 'vertical'
    const doc = ownerDocument(resolvedRootElement)

    const processTouchMove = (
      event: TouchEvent,
      touchState: DrawerTouchScrollState,
      touch: Touch,
    ) => {
      const drawerAxisDelta = isVerticalScrollAxis
        ? touch.clientY - touchState.lastY
        : touch.clientX - touchState.lastX

      // Avoid blocking pinch zoom or text selection adjustments on iOS Safari.
      if (event.touches.length === 2) {
        return
      }

      const allowTouchMove = shouldIgnoreSwipeForTextSelection(doc, resolvedRootElement)

      if (allowTouchMove || nestedDrawerOpen) {
        return
      }

      if (shouldYieldTouchMove(touchState, event, touch, isVerticalScrollAxis)) {
        return
      }

      const scrollTarget = touchState.scrollTarget
      if (!scrollTarget || scrollTarget === doc.documentElement || scrollTarget === doc.body) {
        if (event.cancelable) {
          event.preventDefault()
        }
        // Claim the gesture before the framework's delegated touch handlers see it; dispatching
        // the move through them re-rasterizes the popup content on every frame.
        event.stopPropagation()
        this.swipe.moveNative(event, resolvedRootElement)
        return
      }

      if (!hasScrollableContentOnAxis(scrollTarget, scrollAxis)) {
        // If the scroll container doesn't overflow on the drawer axis, prevent the window from
        // scrolling instead.
        if (event.cancelable) {
          event.preventDefault()
        }
        event.stopPropagation()
        return
      }

      if (drawerAxisDelta !== 0) {
        const canSwipeFromScrollEdge = canSwipeFromScrollEdgeOnMove(
          scrollTarget,
          scrollAxis,
          swipeDirection,
          drawerAxisDelta,
        )

        if (!touchState.allowSwipe) {
          if (event.cancelable && canSwipeFromScrollEdge) {
            touchState.allowSwipe = true
            event.preventDefault()
          } else {
            touchState.allowSwipe = false
          }
        } else if (event.cancelable) {
          event.preventDefault()
        }
      }

      if (touchState.allowSwipe === true) {
        event.stopPropagation()
        this.swipe.moveNative(event, resolvedRootElement)
      }
    }

    const handleNativeTouchMove = (event: TouchEvent) => {
      // The virtual keyboard provider observes the move to tell a tap apart from a drag. It must
      // run even when the swipe gesture below claims the event with `stopPropagation()`, which
      // would otherwise keep the delegated handlers (and the provider) from seeing the move.
      virtualKeyboard?.onTouchMove(event)

      if (this.ignoreTouchSwipe) {
        return
      }

      const touchState = this.touchScrollState
      const touch = event.touches[0]
      if (!touch || !touchState) {
        return
      }

      processTouchMove(event, touchState, touch)
      updateTouchScrollPosition(touchState, touch)
    }

    return addEventListener(doc, 'touchmove', handleNativeTouchMove, {
      passive: false,
      capture: true,
    })
  }

  /**
   * Applies the snap point's progress while no swipe runs. Call it from a layout effect on the
   * snap point range and progress, the swipe's `swiping`, `open`, `nested` and the frontmost
   * height.
   */
  syncSnapPointProgress() {
    const params = this.getParams()
    if (!this.getSnapPointRange(params) || this.swipe.getState().swiping) {
      return
    }

    this.applySwipeProgress(
      !params.open || params.nested ? 0 : (this.getSnapPointProgress(params) ?? 0),
      true,
      false,
    )
  }

  /**
   * Drops a parent drawer's swipe progress to zero when this drawer closes, and returns the
   * reset for the effect's cleanup. Call it from a layout effect on `open` and the parent's
   * `notifyParentSwipeProgressChange`.
   */
  syncParentSwipeProgress(): (() => void) | undefined {
    const { notifyParentSwipeProgressChange, open } = this.getParams()
    if (!notifyParentSwipeProgressChange) {
      return undefined
    }

    if (!open) {
      notifyParentSwipeProgressChange(0)
    }

    return () => {
      notifyParentSwipeProgressChange(0)
    }
  }

  /** Clears a prior swipe's release state on open. Call it from a layout effect on `open`. */
  syncOpen() {
    if (!this.getParams().open) {
      return
    }

    // Skip the swipe reset while `Drawer.SwipeArea` is driving the open: it zeroes the popup's
    // `--drawer-swipe-movement-*`, flashing it fully open for a frame. `clearSwipeRelease`
    // doesn't touch those variables, so it always runs to clear leftover release state of a prior
    // dismiss (e.g. when the popup is kept mounted).
    if (!this.getParams().swipeAreaActive) {
      this.swipe.reset()
    }
    this.clearSwipeRelease()
  }

  /**
   * Takes the current backdrop and returns the viewport's unmount cleanup: the provider's swipe
   * progress back to zero, `data-swiping` off the backdrop and the parent's swiping state
   * finished. Call it when the viewport mounts, and run the result when it unmounts.
   */
  syncUnmount(): () => void {
    const backdropElement = this.store.context.backdropRef.current

    return () => {
      this.getParams().visualStateStore?.set({ swipeProgress: 0, frontmostHeight: 0 })
      setBackdropSwipingAttribute(backdropElement, false)
      // `data-swiping` is set on whichever backdrop is current when a swipe starts, which can
      // differ from the captured element if the backdrop mounted late or changed identity, so
      // the current backdrop and the last one a swipe marked are cleared too.
      const currentBackdrop = this.store.context.backdropRef.current
      if (currentBackdrop !== backdropElement) {
        setBackdropSwipingAttribute(currentBackdrop, false)
      }
      if (
        this.lastSwipingBackdrop !== backdropElement &&
        this.lastSwipingBackdrop !== currentBackdrop
      ) {
        setBackdropSwipingAttribute(this.lastSwipingBackdrop, false)
      }
      this.finishNestedSwipe()
    }
  }

  private resetTouchSwipeState(ignoreSwipe: boolean) {
    this.ignoreTouchSwipe = ignoreSwipe
    this.touchScrollState = null
  }

  private resetTouchTrackingState() {
    this.resetTouchSwipeState(false)
    this.lastPointerType = ''
    this.ignoreNextTouchStartFromPen = false
  }

  /** Whether the viewport takes gestures: open, mounted and no nested drawer open. */
  private get active() {
    const params = this.getParams()
    return params.open && params.mounted && !params.nestedDrawerOpen
  }

  /** Forwards an event to the swipe as the adapters' swipe props do: only while enabled. */
  private forward(handler: (input: SwipeDismissInput) => void, input: SwipeDismissInput) {
    const params = this.getParams()
    if (params.mounted && !params.nestedDrawerOpen) {
      handler(input)
    }
  }

  handlePointerDown = (input: SwipeDismissInput) => {
    const event = input.event as PointerEvent
    this.lastPointerType = event.pointerType
    this.ignoreNextTouchStartFromPen = event.pointerType === 'pen'

    if (!this.active) {
      return
    }

    const elementAtPoint = getElementAtPoint(
      input.currentTarget.getRootNode(),
      event.clientX,
      event.clientY,
    )
    // Pointer drags capture the pointer on press, so they can't wait to see which axis the
    // gesture takes; any `data-base-ui-swipe-ignore` value ignores them.
    if (isSwipeIgnoredTarget(elementAtPoint) || isDrawerContentTarget(elementAtPoint)) {
      return
    }

    if (event.pointerType === 'touch') {
      return
    }

    this.forward(this.swipe.handleStart, input)
  }

  handlePointerMove = (input: SwipeDismissInput) => {
    if ((input.event as PointerEvent).pointerType === 'touch') {
      return
    }

    this.forward(this.swipe.handleMove, input)
  }

  private handlePointerEnd(input: SwipeDismissInput) {
    this.lastPointerType = ''
    if ((input.event as PointerEvent).pointerType !== 'touch') {
      this.forward(this.swipe.handleEnd, input)
    }
  }

  handlePointerUp = (input: SwipeDismissInput) => {
    this.handlePointerEnd(input)
  }

  handlePointerCancel = (input: SwipeDismissInput) => {
    this.handlePointerEnd(input)
  }

  handleTouchStart = (input: SwipeDismissInput) => {
    const event = input.event as TouchEvent
    const startedFromPenPointerDown =
      this.lastPointerType === 'pen' && this.ignoreNextTouchStartFromPen
    if (startedFromPenPointerDown) {
      this.ignoreNextTouchStartFromPen = false
      this.resetTouchSwipeState(false)
      return
    }

    if (!this.active) {
      this.resetTouchSwipeState(false)
      return
    }

    const touch = event.touches[0]
    if (!touch) {
      return
    }

    const rootElement = input.currentTarget
    if (isEventOnRangeInput(event, ownerWindow(rootElement))) {
      this.resetTouchSwipeState(false)
      return
    }

    const elementAtPoint = getElementAtPoint(
      rootElement.getRootNode(),
      touch.clientX,
      touch.clientY,
    )
    const eventTarget = getTarget(event)
    const target = isElement(eventTarget) ? eventTarget : rootElement
    if (!contains(rootElement, target)) {
      this.resetTouchSwipeState(true)
      return
    }

    const params = this.getParams()
    params.virtualKeyboard?.onTouchStart(event)

    const scrollAxis = getScrollAxis(params.swipeDirection)
    const crossScrollAxis: ScrollAxis = scrollAxis === 'vertical' ? 'horizontal' : 'vertical'
    // `x`/`y` hand touch drags along that axis to the element. Any value other than the
    // cross-axis one ignores the swipe outright; a cross-axis element is arbitrated like a
    // native cross-axis scroller in the touch move listener.
    if (isSwipeIgnoredForTouch(elementAtPoint, crossScrollAxis)) {
      this.resetTouchSwipeState(true)
      return
    }
    this.ignoreTouchSwipe = false

    this.touchScrollState = createDrawerTouchScrollState({
      touch,
      target,
      rootElement,
      elementAtPoint,
      popupElement: this.store.context.popupRef.current,
      scrollAxis,
      crossScrollAxis,
      swipeDirection: params.swipeDirection,
    })

    this.forward(this.swipe.handleStart, input)
  }

  handleTouchEnd = (input: SwipeDismissInput) => {
    this.getParams().virtualKeyboard?.onTouchEnd(input.event as TouchEvent)
    this.resetTouchTrackingState()
    this.forward(this.swipe.handleEnd, input)
  }

  handleTouchCancel = (input: SwipeDismissInput) => {
    this.getParams().virtualKeyboard?.onTouchCancel()
    this.resetTouchTrackingState()
    this.forward(this.swipe.handleEnd, input)
  }
}
