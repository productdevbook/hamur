import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  applyLimited,
  createToastMetadata,
  createToastSelectors,
  resolvePromiseOptions,
  ToastSwipeTracker,
} from '@hamur/ui-core'
import type {
  SwipeDirection,
  SwipePoint,
  ToastLike,
  ToastManagerCore,
  ToastState,
  ToastSwipeEndResult,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, keyed, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Keyed } from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { generateId } from '@hamur/ui-utils/generateId'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from '@hamur/ui-utils/useTimeout'
import { matchesFocusVisible } from './popups/element'
import type { AnchoredPositionResult } from './popups/anchoredPosition'
import { focusGuardAria } from './popups/portalOwner'
import {
  buttonAttrs,
  buttonProps,
  INITIAL_POSITIONER_STYLE,
  positionerProps,
} from './popups/popupSlots'
import { toastApi, toastPlacement } from './popups/toastRuntime'
import type {
  RuntimeToast,
  ToastPartProps,
  ToastRenderer,
  ToastRuntime,
  ToastSwipeView,
} from './popups/toastRuntime'
import { getElementTransform } from './tabs'

export { swipeDirections, toastPlacement } from './popups/toastRuntime'
export type {
  RuntimeToast,
  ToastPartProps,
  ToastRenderer,
  ToastRuntime,
  ToastSwipeView,
} from './popups/toastRuntime'

/** What the toast list needs of the store that holds its state. */
export interface ToastStoreHost<T extends ToastLike> {
  readonly state: ToastState<T>
  set<Key extends keyof ToastState<T>>(key: Key, value: ToastState<T>[Key]): void
  update(changes: Partial<ToastState<T>>): void
}

type ToastInternalUpdate<T extends ToastLike> = Partial<Omit<T, 'id' | 'updateKey'>>

interface TimerInfo {
  timeout?: Timeout | undefined
  /** Timestamp of the last time the timeout started running. */
  start: number
  /** Full timeout duration, used to restart a timer that elapsed while throttled. */
  delay: number
  /** Time left before the toast auto-dismisses, excluding any paused time. */
  remaining: number
  callback: () => void
}

/**
 * The toast list's behavior over a store: adding, updating and closing toasts, the auto-dismiss
 * timers (paused while hovering or focused, suspended while the provider is torn down), promise
 * toasts, and returning focus when the focused toast goes away.
 */
export class ToastController<T extends ToastLike> {
  private readonly selectors = createToastSelectors<T>()

  private timers = new Map<string, TimerInfo>()

  private areTimersPaused = false

  /**
   * Whether the provider's effects are torn down, e.g. while it's inside a hidden `<Activity>`.
   * Timers don't run while suspended, independently of the hover/focus pause in `areTimersPaused`.
   */
  private areTimersSuspended = false

  constructor(private readonly host: ToastStoreHost<T>) {}

  syncProviderProps(timeout: number, limit: number) {
    const state = this.host.state
    const limitChanged = state.limit !== limit

    if (state.timeout === timeout && !limitChanged) {
      return
    }

    const updates = { timeout, limit } as Pick<
      ToastState<T>,
      'timeout' | 'limit' | 'toasts' | 'toastMetadata'
    >

    if (limitChanged) {
      const newToasts = applyLimited(state.toasts, limit)
      updates.toasts = newToasts
      updates.toastMetadata = createToastMetadata(newToasts)
    }

    this.host.update(updates)
  }

  disposeEffect = () => {
    // The cleanup also runs while a hidden `<Activity>` keeps the store alive, so when the effect
    // runs again, resume the timers with their remaining time unless an interaction pauses them.
    if (this.areTimersSuspended) {
      this.areTimersSuspended = false
      if (!this.areTimersPaused) {
        this.startTimers()
      }
    }

    return () => {
      this.areTimersSuspended = true
      this.stopTimers()
    }
  }

  removeToast(toastId: string, skipOnRemove: boolean = false) {
    const state = this.host.state
    const index = this.selectors.toastIndex(state, toastId)
    if (index === -1) {
      return
    }

    const toast = state.toasts[index]
    const newToasts = [...state.toasts]
    newToasts.splice(index, 1)
    this.setToasts(newToasts)
    if (!skipOnRemove) toast?.onRemove?.()
  }

  addToast = (toast: Partial<Omit<T, 'updateKey'>>): string => {
    const { timeout, limit } = this.host.state
    const id = toast.id || generateId('toast')

    if (toast.id) {
      const existingToast = this.selectors.toast(this.host.state, toast.id)

      if (existingToast) {
        if (existingToast.transitionStatus === 'ending') {
          this.removeToast(toast.id, true)
        } else {
          const { id: ignoredId, transitionStatus: ignoredTransitionStatus, ...updates } = toast
          this.updateToastInternal(toast.id, updates as ToastInternalUpdate<T>, true, true)
          return toast.id
        }
      }
    }

    const toastToAdd = {
      ...toast,
      id,
      updateKey: 0,
      transitionStatus: 'starting',
    } as unknown as T

    const updatedToasts = [toastToAdd, ...this.host.state.toasts]
    this.setToasts(applyLimited(updatedToasts, limit))

    const duration = toastToAdd.timeout ?? timeout
    if (toastToAdd.type !== 'loading' && duration > 0) {
      this.scheduleTimer(id, duration, () => this.closeToast(id))
    }

    if (this.selectors.expandedOrOutOfFocus(this.host.state)) {
      this.pauseTimers()
    }

    return id
  }

  updateToast = (
    id: string,
    updates: ToastInternalUpdate<T> | ((prevToast: T) => ToastInternalUpdate<T>),
  ) => {
    const prevToast = this.selectors.toast(this.host.state, id)
    // Never run the updater for an update the store is going to ignore.
    if (!prevToast || prevToast.transitionStatus === 'ending') {
      return
    }

    // The updater may have called back into the store, so the internal update
    // reads the current state again.
    this.updateToastInternal(
      id,
      typeof updates === 'function' ? updates(prevToast) : updates,
      false,
      true,
    )
  }

  updateToastInternal = (
    id: string,
    updates: ToastInternalUpdate<T>,
    resetTimer: boolean = false,
    markUpdated: boolean = false,
  ) => {
    const { timeout, toasts } = this.host.state
    const prevToast = this.selectors.toast(this.host.state, id)
    if (!prevToast) {
      return
    }

    // Ignore updates for toasts that are already closing.
    // This prevents races where async updates (e.g. promise success/error)
    // can block a dismissal from completing.
    if (prevToast.transitionStatus === 'ending') {
      return
    }

    const nextToast: T = {
      ...prevToast,
      ...updates,
      ...(markUpdated && {
        updateKey: prevToast.updateKey + 1,
      }),
    }

    this.setToasts(toasts.map((toast) => (toast.id === id ? nextToast : toast)))

    const nextTimeout = nextToast.timeout ?? timeout
    const prevTimeout = prevToast.timeout ?? timeout

    const timeoutUpdated = Object.hasOwn(updates, 'timeout')

    const shouldHaveTimer =
      nextToast.transitionStatus !== 'ending' && nextToast.type !== 'loading' && nextTimeout > 0

    const hasTimer = this.timers.has(id)
    const timeoutChanged = prevTimeout !== nextTimeout
    const wasLoading = prevToast.type === 'loading'

    if (!shouldHaveTimer && hasTimer) {
      this.clearTimer(id)
      return
    }

    // Schedule or reschedule timer if needed
    if (
      shouldHaveTimer &&
      (!hasTimer || timeoutChanged || timeoutUpdated || wasLoading || resetTimer)
    ) {
      this.clearTimer(id)

      this.scheduleTimer(id, nextTimeout, () => this.closeToast(id))

      if (this.selectors.expandedOrOutOfFocus(this.host.state)) {
        this.pauseTimers()
      }
    }
  }

  closeToast = (toastId?: string) => {
    const closeAll = toastId === undefined
    const { limit, toasts } = this.host.state
    let toastsToClose: T[]

    if (closeAll) {
      toastsToClose = toasts
      this.clearTimers()
    } else {
      const toast = this.selectors.toast(this.host.state, toastId)
      if (!toast) {
        return
      }
      toastsToClose = [toast]
      this.clearTimer(toastId)
    }

    const closing = toastsToClose[0]?.ref?.current
    const moveFocus =
      closeAll || (closing && contains(closing, activeElement(ownerDocument(closing))))
    const endingToasts = toasts.map((item) =>
      closeAll || item.id === toastId
        ? { ...item, transitionStatus: 'ending' as const, height: 0 }
        : item,
    )
    const newToasts = applyLimited(endingToasts, limit)
    this.setToasts(newToasts, !newToasts.some((toast) => toast.transitionStatus !== 'ending'))

    toastsToClose.forEach((toast) => {
      if (toast.transitionStatus !== 'ending') {
        toast.onClose?.()
      }
    })

    if (moveFocus) this.handleFocusManagement(toastId)
  }

  promiseToast = <Value>(
    promiseValue: Promise<Value>,
    options: {
      loading: any
      success: any
      error: any
    },
  ): Promise<Value> => {
    // Create a loading toast (which does not auto-dismiss).
    const loadingOptions = resolvePromiseOptions<object, never>(options.loading)
    const id = this.addToast({
      ...loadingOptions,
      type: 'loading',
    } as Partial<Omit<T, 'updateKey'>>)

    const handledPromise = promiseValue
      .then((result: Value) => {
        const successOptions = resolvePromiseOptions<any, Value>(options.success, result)
        this.updateToast(id, {
          ...successOptions,
          type: 'success',
          timeout: successOptions.timeout,
        })

        return result
      })
      .catch((error) => {
        const errorOptions = resolvePromiseOptions<any, unknown>(options.error, error)
        this.updateToast(id, {
          ...errorOptions,
          type: 'error',
          timeout: errorOptions.timeout,
        })

        return Promise.reject(error)
      })

    // Private API used exclusively by `Manager` to handoff the promise
    // back to the manager after it's handled here.
    if ({}.hasOwnProperty.call(options, 'setPromise')) {
      ;(options as any).setPromise(handledPromise)
    }

    return handledPromise
  }

  pauseTimers() {
    if (this.areTimersPaused) {
      return
    }
    this.areTimersPaused = true
    this.stopTimers()
  }

  resumeTimers() {
    if (!this.areTimersPaused) {
      return
    }
    this.areTimersPaused = false
    if (!this.areTimersSuspended) {
      this.startTimers()
    }
  }

  private stopTimers() {
    this.timers.forEach((timer) => {
      // Timers added while stopped never ran, and stopped timers already
      // recorded their remaining time, so leave both alone.
      if (timer.timeout?.isStarted()) {
        timer.timeout.clear()
        // `start` is stamped on every resume, so subtracting from `remaining`
        // (rather than from the original delay) keeps repeated pause/resume
        // cycles from handing the toast extra time.
        timer.remaining = Math.max(timer.remaining - (Date.now() - timer.start), 0)
      }
    })
  }

  private startTimers() {
    this.timers.forEach((timer, id) => {
      timer.remaining = timer.remaining > 0 ? timer.remaining : timer.delay
      timer.timeout ??= Timeout.create()
      timer.timeout.start(timer.remaining, () => {
        this.handleTimerFired(id)
        timer.callback()
      })
      timer.start = Date.now()
    })
  }

  restoreFocusToPrevElement() {
    const { prevFocusElement, viewport } = this.host.state
    const doc = ownerDocument(prevFocusElement)
    // `body` can't be focused, so return focus to it by blurring whatever has it.
    if (prevFocusElement === doc.body) {
      ;(activeElement(doc) as HTMLElement | null)?.blur()
    } else {
      prevFocusElement?.focus({ preventScroll: true })
    }
    const restored = !contains(viewport, activeElement(doc))
    // Clear the F6 origin so later visits don't restore stale focus. Keep it if focus couldn't
    // leave: clearing it unmounts the focus guards, and a focused guard would drop focus without
    // a blur, leaving the viewport `focused`.
    if (restored) {
      this.host.set('prevFocusElement', null)
    }
    return restored
  }

  handleDocumentPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      return
    }

    const target = getTarget(event) as Element | null
    if (contains(this.host.state.viewport, target)) {
      return
    }

    // This is explicit touch activity outside the viewport, so the paused
    // interaction state should end even if the window focus state is unchanged.
    this.resumeTimers()
    this.host.update({ hovering: false, focused: false })
  }

  private scheduleTimer(id: string, delay: number, callback: () => void) {
    const start = Date.now()
    const shouldStartActive =
      !this.areTimersSuspended && !this.selectors.expandedOrOutOfFocus(this.host.state)
    const currentTimeout = shouldStartActive ? Timeout.create() : undefined

    currentTimeout?.start(delay, () => {
      this.handleTimerFired(id)
      callback()
    })

    this.timers.set(id, {
      timeout: currentTimeout,
      start,
      delay,
      remaining: delay,
      callback,
    })
  }

  private clearTimers() {
    this.timers.forEach((timer) => {
      timer.timeout?.clear()
    })
    this.timers.clear()
    this.areTimersPaused = false
  }

  private clearTimer(id: string) {
    const timer = this.timers.get(id)
    timer?.timeout?.clear()
    this.timers.delete(id)

    this.resetPausedStateIfNoTimersRemain()
  }

  private handleTimerFired(id: string) {
    this.timers.delete(id)
    this.resetPausedStateIfNoTimersRemain()
  }

  private resetPausedStateIfNoTimersRemain() {
    if (this.timers.size === 0) {
      // No timers remain to keep paused; clear the flag so a fresh toast's
      // running timer can be paused again on hover/focus.
      this.areTimersPaused = false
    }
  }

  private setToasts(newToasts: T[], clearInteraction: boolean = newToasts.length === 0) {
    const updates = {
      toasts: newToasts,
      toastMetadata: createToastMetadata(newToasts),
    } as Pick<ToastState<T>, 'toasts' | 'toastMetadata' | 'hovering' | 'focused'>

    if (clearInteraction) {
      updates.hovering = false
      updates.focused = false
      this.areTimersPaused = false
    }

    this.host.update(updates)
  }

  private handleFocusManagement(toastId: string | undefined) {
    const { viewport } = this.host.state
    const activeEl = activeElement(ownerDocument(viewport))
    if (!viewport || !contains(viewport, activeEl) || !matchesFocusVisible(activeEl)) {
      return
    }

    if (toastId === undefined) {
      this.restoreFocusToPrevElement()
      return
    }

    const toasts = this.selectors.toasts(this.host.state)
    const currentIndex = this.selectors.toastIndex(this.host.state, toastId)

    // A toast that was `limited` stays `inert` until the framework commits, so it can't take focus yet.
    const scan = (from: number, step: number) => {
      for (let index = from; index >= 0 && index < toasts.length; index += step) {
        const element = toasts[index].ref?.current
        if (toasts[index].transitionStatus !== 'ending' && element && !element.inert) {
          return element
        }
      }
      return null
    }

    // Try to find the next toast that can hold focus, then fall back to the previous one.
    const nextElement = scan(currentIndex + 1, 1) ?? scan(currentIndex - 1, -1)

    if (nextElement) {
      nextElement.focus()
    } else {
      this.restoreFocusToPrevElement()
    }
  }
}

/** Puts each toast's nodes before `end` in the list's order, moving only what is out of place. */
export function placeToasts(
  toasts: readonly { id: string }[],
  nodesOf: (id: string) => readonly Node[] | undefined,
  end: Node,
) {
  let next = end
  for (const toast of [...toasts].reverse())
    for (const node of [...(nodesOf(toast.id) ?? [])].reverse()) {
      if (node.nextSibling !== next) next.parentNode?.insertBefore(node, next)
      next = node
    }
}

/** Keeps `end` the last child of `host` when the page appends after it; returns the stop. */
export function keepLast(host: Node, end: Node) {
  const observer = new MutationObserver(() => {
    if (end.parentNode === host && end.nextSibling) host.appendChild(end)
  })
  observer.observe(host, { childList: true })
  return () => observer.disconnect()
}

/** The natural height of a toast: its height with `height: auto`. */
export function measureToastHeight(element: HTMLElement): number {
  const previousHeight = element.style.height
  element.style.height = 'auto'

  const height = element.offsetHeight

  element.style.height = previousHeight

  return height
}

/** Selectors of elements inside a toast that start no swipe. */
export const TOAST_INTERACTIVE_SELECTOR = 'button,a,input,textarea,[role="button"]'

export interface ToastSwipeState {
  swiping: boolean
  swipeDirection: SwipeDirection | undefined
  dragOffset: SwipePoint
  initialTransform: { x: number; y: number; scale: number }
}

export interface ToastSwipeParams {
  /** The directions the toast can be swiped in; empty for an anchored toast. */
  directions: SwipeDirection[]
  /** Selector of elements that start no swipe, in addition to the interactive ones. */
  ignoreSelector: string
  /** Called on a touch press, before the swipe starts: the viewport pauses the timers. */
  onTouchPress: () => void
  /** Called when a swipe starts, so the list can mark itself hovered. */
  onSwipeStart: () => void
  /** Called with the toast to dismiss when a release passes the threshold. */
  onDismiss: () => void
  onStateChange: (state: ToastSwipeState) => void
}

/**
 * One toast's swipe-to-dismiss over pointer events: the pointer capture and the document listeners
 * of the drag, the touch scroll guard and the gesture itself (a `ToastSwipeTracker`). It reports the
 * state through `onStateChange`.
 */
export class ToastSwipeController {
  private tracker = new ToastSwipeTracker()
  private activePointerId: number | null = null
  private abortController: AbortController | null = null
  private state: ToastSwipeState = {
    swiping: false,
    swipeDirection: undefined,
    dragOffset: { x: 0, y: 0 },
    initialTransform: { x: 0, y: 0, scale: 1 },
  }

  constructor(private readonly getParams: () => ToastSwipeParams) {}

  getState() {
    return this.state
  }

  /** Whether a pointer is dragging the toast. */
  get isActive() {
    return this.activePointerId !== null
  }

  dispose = () => {
    this.abortController?.abort()
    this.abortController = null
  }

  private setState(patch: Partial<ToastSwipeState>) {
    this.state = { ...this.state, ...patch }
    this.getParams().onStateChange(this.state)
  }

  /** Clears the swipe of a previous lifecycle, so a retained toast doesn't stay offset. */
  reset() {
    this.tracker.reset()
    this.setState({
      swipeDirection: undefined,
      initialTransform: { x: 0, y: 0, scale: 1 },
      dragOffset: { x: 0, y: 0 },
    })
  }

  handlePointerDown = (event: PointerEvent, element: HTMLElement) => {
    const params = this.getParams()
    if (event.button !== 0) {
      return
    }

    if (event.pointerType === 'touch') {
      params.onTouchPress()
    }

    const target = getTarget(event) as HTMLElement | null

    if (closest(target, `${TOAST_INTERACTIVE_SELECTOR},${params.ignoreSelector}`)) {
      return
    }

    this.activePointerId = event.pointerId
    const transform = getElementTransform(element)
    this.tracker.start({ x: event.clientX, y: event.clientY }, transform)

    params.onSwipeStart()
    this.setState({
      initialTransform: transform,
      dragOffset: { x: transform.x, y: transform.y },
      swiping: true,
    })

    this.abortController?.abort()
    const abortController = new AbortController()
    this.abortController = abortController

    const doc = ownerDocument(element)
    doc.addEventListener('pointerup', this.handleSwipeEnd, { signal: abortController.signal })
    doc.addEventListener('pointercancel', this.handleSwipeEnd, { signal: abortController.signal })

    element.setPointerCapture?.(event.pointerId)
  }

  handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId !== this.activePointerId) {
      return
    }

    // Prevent text selection on Safari
    event.preventDefault()

    const { dragOffset, swipeDirection } = this.tracker.move(event, this.getParams().directions)
    this.setState({
      dragOffset,
      ...(swipeDirection !== undefined && { swipeDirection }),
    })
  }

  handleSwipeEnd = (event: PointerEvent) => {
    if (event.pointerId !== this.activePointerId) {
      return
    }

    this.activePointerId = null
    this.abortController?.abort()
    this.abortController = null

    const result: ToastSwipeEndResult = this.tracker.end(
      this.getParams().directions,
      event.type === 'pointercancel',
    )

    if (result.type === 'dismiss') {
      this.setState({ swiping: false, swipeDirection: result.direction })
      this.getParams().onDismiss()
      return
    }

    this.setState({
      swiping: false,
      swipeDirection: undefined,
      dragOffset: this.tracker.dragOffset,
    })
  }

  /**
   * Blocks native scrolling while dragging; pointermove's `preventDefault` is not enough on iOS.
   * Returns the cleanup.
   */
  connectTouchGuard(element: HTMLElement) {
    return addEventListener(
      element,
      'touchmove',
      (event: TouchEvent) => {
        if (
          this.activePointerId === null ||
          !contains(element, getTarget(event) as HTMLElement | null)
        ) {
          return
        }

        event.preventDefault()
      },
      { passive: false },
    )
  }

  /** The inline styles of the drag: the transform while swiping and the movement variables. */
  getDragStyles(cssVars: { x: string; y: string }): Record<string, string | undefined> {
    const { swiping, dragOffset, initialTransform } = this.state
    const deltaX = dragOffset.x - initialTransform.x
    const deltaY = dragOffset.y - initialTransform.y

    return {
      transition: swiping ? 'none' : undefined,
      // While swiping, freeze the element at its current visual transform so it doesn't snap to the
      // end position.
      transform: swiping
        ? `translateX(${dragOffset.x}px) translateY(${dragOffset.y}px) scale(${initialTransform.scale})`
        : undefined,
      [cssVars.x]: `${deltaX}px`,
      [cssVars.y]: `${deltaY}px`,
    }
  }
}

export interface ToastViewportParams<T extends ToastLike = ToastLike> {
  controller: ToastController<T>
  host: ToastStoreHost<T>
}

/**
 * The viewport's interaction state: window focus and blur, the F6 shortcut that moves focus to it,
 * touch presses outside it, hover, focus and the deferred mouse leave. It pauses the timers and
 * flips the `hovering`, `focused` and `isWindowFocused` flags on the toast list.
 */
export class ToastViewportController<T extends ToastLike = ToastLike> {
  private readonly selectors = createToastSelectors<T>()
  private markedReadyForMouseLeave = false
  private touchActive = false
  private windowFocusTimeout = new Timeout()

  constructor(private readonly getParams: () => ToastViewportParams<T>) {}

  dispose = () => {
    this.windowFocusTimeout.clear()
  }

  /**
   * Starts listening: window focus is tracked even while empty, so toasts added in the background
   * start paused; `isEmpty` only toggles the F6 and touch listeners. Returns the cleanup.
   */
  connect(isEmpty: boolean) {
    const { host, controller } = this.getParams()
    const viewport = host.state.viewport
    if (!viewport) {
      return undefined
    }

    const win = ownerWindow(viewport)
    const doc = ownerDocument(viewport)

    // Listen globally for F6 so we can force-focus the viewport.
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      // Skip presses another viewport already handled.
      if (event.key !== 'F6' || event.defaultPrevented) {
        return
      }

      event.preventDefault()
      // Set the restore target before focusing: consumer focus handlers may close the toasts.
      host.set('prevFocusElement', activeElement(doc) as HTMLElement | null)
      // `handleFocus` pauses only on visible focus, which script focus doesn't get everywhere.
      viewport.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
    }

    const handleWindowBlur = (event: FocusEvent) => {
      if (getTarget(event) !== win) {
        return
      }

      this.windowFocusTimeout.clear()
      host.set('isWindowFocused', false)
      controller.pauseTimers()
    }

    const handleWindowFocus = (event: FocusEvent) => {
      if (event.relatedTarget) {
        return
      }

      // This capture listener also sees element focus, e.g. a click on a toast while nothing
      // had focus. Wait for `handleFocus` so keyboard focus inside the viewport keeps the pause,
      // and resume after the flag flips so toasts added in between start running too.
      this.windowFocusTimeout.start(0, () => {
        host.set('isWindowFocused', true)
        if (!this.selectors.expanded(host.state)) {
          controller.resumeTimers()
        }
      })
    }

    return mergeCleanups(
      addEventListener(win, 'blur', handleWindowBlur, true),
      addEventListener(win, 'focus', handleWindowFocus, true),
      !isEmpty && addEventListener(win, 'keydown', handleGlobalKeyDown),
      !isEmpty && addEventListener(doc, 'pointerdown', controller.handleDocumentPointerDown, true),
    )
  }

  /** Where focus goes when it leaves the viewport through a guard: the first toast that can hold it. */
  handleFocusGuard(relatedTarget: EventTarget | null) {
    const { host, controller } = this.getParams()
    // If we're coming off the container, move to the first toast that can hold
    // focus, skipping toasts that are animating out or inert because they're limited.
    const firstFocusableToast =
      relatedTarget === host.state.viewport
        ? host.state.toasts.find((toast) => toast.transitionStatus !== 'ending' && !toast.limited)
        : undefined

    if (firstFocusableToast) {
      firstFocusableToast.ref?.current?.focus()
    } else {
      controller.restoreFocusToPrevElement()
    }
  }

  /** Returns `true` when the key press was handled and the default action must be cancelled. */
  handleKeyDown(event: {
    key: string
    shiftKey: boolean
    defaultPrevented: boolean
    nativeTarget: EventTarget | null
    stopPropagation: () => void
  }) {
    const { host, controller } = this.getParams()
    if (event.defaultPrevented) {
      return false
    }

    const isF6 = event.key === 'F6'
    if (isF6) {
      // Keep F6 pressed inside the viewport away from the global F6 listeners (including this
      // one's), which would pull focus back to the viewport. Without a return target, leave the
      // default action to the browser.
      event.stopPropagation()
    }

    return (
      (isF6 ||
        (event.key === 'Tab' && event.shiftKey && event.nativeTarget === host.state.viewport)) &&
      Boolean(host.state.prevFocusElement) &&
      // Cancel only if focus moved: a hidden or disabled return target leaves the
      // browser free to move focus. `handleBlur` resumes the timers.
      controller.restoreFocusToPrevElement()
    )
  }

  flushMouseLeave = () => {
    const { host, controller } = this.getParams()
    const hasEndingToasts = host.state.toasts.some((toast) => toast.transitionStatus === 'ending')

    if (hasEndingToasts || this.touchActive || !this.markedReadyForMouseLeave) {
      return
    }

    // Apply any mouseleave that was deferred until transitions finished.
    host.set('hovering', false)
    if (!this.selectors.expandedOrOutOfFocus(host.state)) {
      controller.resumeTimers()
    }
    this.markedReadyForMouseLeave = false
  }

  handleMouseEnter = () => {
    const { host, controller } = this.getParams()
    controller.pauseTimers()
    host.set('hovering', true)
    this.markedReadyForMouseLeave = false
  }

  handleMouseLeave = () => {
    // Defer to `flushMouseLeave`: while toasts are transitioning out or a touch gesture is active it
    // records the intent and collapses later; otherwise it collapses immediately.
    this.markedReadyForMouseLeave = true
    this.flushMouseLeave()
  }

  handlePointerDown = (pointerType: string) => {
    if (pointerType === 'touch') {
      this.touchActive = true
    }
  }

  handlePointerEnd = (pointerType: string) => {
    if (pointerType !== 'touch') {
      return
    }

    this.touchActive = false
    this.flushMouseLeave()
  }

  handleFocus = () => {
    const { host, controller } = this.getParams()
    if (host.state.focused) {
      return
    }

    // Only set focused when the active element is focus-visible.
    // This prevents the viewport from staying expanded when clicking inside without
    // keyboard navigation.
    const activeEl = activeElement(ownerDocument(host.state.viewport))
    if (contains(host.state.viewport, activeEl) && matchesFocusVisible(activeEl)) {
      host.set('focused', true)
      controller.pauseTimers()
    }
  }

  handleBlur = (relatedTarget: EventTarget | null) => {
    const { host, controller } = this.getParams()
    if (!host.state.focused || contains(host.state.viewport, relatedTarget as HTMLElement | null)) {
      return
    }

    host.set('focused', false)
    if (!this.selectors.expandedOrOutOfFocus(host.state)) {
      controller.resumeTimers()
    }
  }
}

/** The list's state and its controller over a plain object, for a test or a renderer of its own. */
export class ToastStore<T extends ToastLike = ToastLike> implements ToastStoreHost<T> {
  state: ToastState<T>
  readonly controller: ToastController<T>

  constructor(initialState: Omit<ToastState<T>, 'toastMetadata'>) {
    this.state = { ...initialState, toastMetadata: createToastMetadata(initialState.toasts) }
    this.controller = new ToastController<T>(this)
  }

  set<Key extends keyof ToastState<T>>(key: Key, value: ToastState<T>[Key]) {
    this.update({ [key]: value } as Partial<ToastState<T>>)
  }

  update(changes: Partial<ToastState<T>>) {
    this.state = { ...this.state, ...changes }
  }

  setViewport = (viewport: HTMLElement | null) => this.set('viewport', viewport)
  syncProviderProps = (timeout: number, limit: number) =>
    this.controller.syncProviderProps(timeout, limit)

  disposeEffect = () => this.controller.disposeEffect()
  removeToast = (id: string, skipOnRemove?: boolean) =>
    this.controller.removeToast(id, skipOnRemove)

  addToast = (toast: any) => this.controller.addToast(toast)
  updateToast = (id: string, updates: any) => this.controller.updateToast(id, updates)
  updateToastInternal = (id: string, updates: any, resetTimer?: boolean, markUpdated?: boolean) =>
    this.controller.updateToastInternal(id, updates, resetTimer, markUpdated)

  closeToast = (id?: string) => this.controller.closeToast(id)
  promiseToast = <Value>(promise: Promise<Value>, options: any) =>
    this.controller.promiseToast(promise, options)

  pauseTimers = () => this.controller.pauseTimers()
  resumeTimers = () => this.controller.resumeTimers()
  restoreFocusToPrevElement = () => this.controller.restoreFocusToPrevElement()
  handleDocumentPointerDown = (event: PointerEvent) =>
    this.controller.handleDocumentPointerDown(event)
}

export const toastSelectors = /* @__PURE__ */ createToastSelectors()

type View = ToastState<RuntimeToast> & {
  readonly swipes: Record<string, ToastSwipeView>
  readonly titles: Record<string, string>
  readonly descriptions: Record<string, string>
  readonly placements: Record<string, AnchoredPositionResult>
  readonly closeFocus: Keyed<string | null>
}
type Part = ToastPartProps & Record<string, any>

const runtimeOf = (api: unknown) => api as ToastRuntime
const flag = (value: boolean) => (value ? '' : undefined)
const expanded = (state: View) => state.hovering || state.focused
const meta = (state: View, props: Part) => state.toastMetadata.get(props.key)
const typeAttr = { 'data-type': (_: View, __: unknown, props: Part) => props.toast.type }
const typeState = (_: View, __: unknown, props: Part) => ({ type: props.toast.type })
// The key and, but for the root and the positioner, the toast are filled by the renderer.
const keyProps = (isPublic = false) => ({
  key: /* @__PURE__ */ opt.id({ internal: true }),
  toast: /* @__PURE__ */ opt.value<RuntimeToast>({
    default: { id: '', updateKey: 0 },
    internal: !isPublic,
  }),
})
const VISUALLY_HIDDEN =
  'clip-path: inset(50%);overflow: hidden;white-space: nowrap;border: 0px;padding: 0px;' +
  'width: 1px;height: 1px;margin: 0px;position: fixed;top: -1px;left: 0px;'
const IDLE_SWIPE = '--toast-swipe-movement-x: 0px;--toast-swipe-movement-y: 0px;'
const ROOT_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown']
const VIEWPORT_EVENTS =
  'mouseover mousemove mouseout focusin focusout keydown click pointerdown pointerup pointercancel'.split(
    ' ',
  )
const handlers = (types: string[], run: (type: string, event: Event, part: any) => void) =>
  Object.fromEntries(
    types.map((type) => [type, (event: Event, part: any) => run(type, event, part)]),
  )

// A toast removed from the list while its parts are still bound keeps the index it last had.
const lastIndex = new WeakMap<object, number>()
const indexOf = (state: View, props: Part) => {
  const entry = meta(state, props)
  const index = props.toast.transitionStatus === 'ending' ? entry?.domIndex : entry?.visibleIndex
  // The toast's `ref` is the one object that outlives the new toast objects its updates make.
  const holder = props.toast.ref ?? props.toast
  if (index !== undefined) lastIndex.set(holder, index)
  return index ?? lastIndex.get(holder) ?? -1
}
/** Where the positioner is, or before its first placement the side and align it asks for. */
const placementOf = (
  state: View,
  props: Part,
): Pick<AnchoredPositionResult, 'style' | 'side' | 'align' | 'anchorHidden'> => {
  const placed = state.placements[props.key]
  if (placed) return placed
  const { side = 'top', align = 'center' } = toastPlacement(props)
  return { side, align, anchorHidden: false, style: INITIAL_POSITIONER_STYLE }
}

const toastButton = (press: (part: any) => void) => ({
  props: { ...keyProps(), ...buttonProps },
  press(part: any, event: Event) {
    if (part.props.disabled) event.preventDefault()
    else press(part)
  },
  state: (_: View, __: unknown, props: Part) => ({
    type: props.toast.type,
    disabled: props.disabled as boolean,
  }),
})

/**
 * Toast as a primitive (01 · The primitive, Popup layer; BN-481). The instance is the provider:
 * the list of toasts, their timers and the manager it listens to, with no element of its own. The
 * viewport, the portal and the focus guards are its parts, and each toast's parts are keyed by the
 * toast's id: the root, its content, title, description, action and close, and the positioner and
 * arrow of an anchored toast. Each root's open path is the popup layer's, on `toastPreset`.
 */
export const toastPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'toast',
  options: /* @__PURE__ */ defineOptions({
    timeout: /* @__PURE__ */ opt.number({ default: 5000 }),
    limit: /* @__PURE__ */ opt.number({ default: 3 }),
    toastManager: /* @__PURE__ */ opt.value<Pick<ToastManagerCore, ' subscribe'> | undefined>(),
    /** What the renderer gives the runtime (`flushSync`). */
    renderer: /* @__PURE__ */ opt.value<ToastRenderer | undefined>({ internal: true }),
  }),
  // The focus guards and the announcer come and go at once, with no exit to wait for.
  uses: [{ name: 'toast', capability: { name: 'toast', slots: ['guard', 'announcer'] } }],
  state: (options) => ({
    toasts: [] as RuntimeToast[],
    toastMetadata: createToastMetadata<RuntimeToast>([]),
    hovering: false,
    focused: false,
    isWindowFocused: true,
    timeout: options.timeout as number,
    limit: options.limit as number,
    viewport: null as HTMLElement | null,
    prevFocusElement: null as HTMLElement | null,
    swipes: {} as Record<string, ToastSwipeView>,
    titles: {} as Record<string, string>,
    descriptions: {} as Record<string, string>,
    placements: {} as Record<string, AnchoredPositionResult>,
    closeFocus: keyed<string | null>(null),
  }),
  api: (context: any) => toastApi(context),
  slots: (slot: any) => ({
    viewport: slot({
      attrs: {
        tabindex: '-1',
        role: 'region',
        'aria-live': 'polite',
        'aria-atomic': 'false',
        'aria-relevant': 'additions text',
        'aria-label': 'Notifications',
        style: (state: View) =>
          state.toasts[0]?.height ? `--toast-frontmost-height: ${state.toasts[0].height}px;` : '',
        'data-expanded': (state: View) => flag(expanded(state)),
      },
      on: handlers(VIEWPORT_EVENTS, (type, event, part) =>
        runtimeOf(part.api).viewportEvent(type, event, part.el),
      ),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindViewport(el as HTMLElement),
      state: (state: View) => ({ expanded: expanded(state) }),
    }),
    guard: slot({
      props: { key: /* @__PURE__ */ opt.id() },
      attrs: {
        tabindex: '0',
        'aria-hidden': () => (focusGuardAria() as { 'aria-hidden'?: string })['aria-hidden'],
        role: () => (focusGuardAria() as { role?: string }).role,
        'data-base-ui-focus-guard': '',
        style: VISUALLY_HIDDEN,
      },
      present: (state: View) => state.toasts.length > 0 && state.prevFocusElement != null,
      on: { focusin: (event: FocusEvent, part: any) => runtimeOf(part.api).guardFocus(event) },
    }),
    announcer: slot({
      attrs: { style: VISUALLY_HIDDEN },
      present: (state: View) =>
        !state.focused && state.toasts.some((toast) => toast.priority === 'high'),
    }),
    portal: slot({
      props: { container: /* @__PURE__ */ opt.value() },
      attrs: { 'data-base-ui-portal': '' },
      bind: (_: Element, part: any) => runtimeOf(part.api).bindPortal(),
    }),
    toast: slot({
      props: {
        ...keyProps(true),
        swipeDirection: /* @__PURE__ */ opt.value<SwipeDirection | SwipeDirection[]>({
          default: ['down', 'right'],
        }),
      },
      attrs: {
        role: (_: View, __: unknown, props: Part) =>
          props.toast.priority === 'high' ? 'alertdialog' : 'dialog',
        tabindex: '0',
        'aria-modal': 'false',
        'aria-labelledby': (state: View, _: unknown, props: Part) => state.titles[props.key],
        'aria-describedby': (state: View, _: unknown, props: Part) => state.descriptions[props.key],
        'aria-hidden': (state: View, _: unknown, props: Part) =>
          props.toast.priority === 'high' && !state.focused ? 'true' : undefined,
        inert: (_: View, __: unknown, props: Part) => flag(Boolean(props.toast.limited)),
        style: (state: View, _: unknown, props: Part) =>
          `${state.swipes[props.key]?.style ?? IDLE_SWIPE}--toast-index: ${indexOf(state, props)};` +
          `--toast-offset-y: ${meta(state, props)?.offsetY ?? 0}px;` +
          (props.toast.height ? `--toast-height: ${props.toast.height}px;` : ''),
        'data-starting-style': (_: View, __: unknown, props: Part) =>
          flag(props.toast.transitionStatus === 'starting'),
        'data-ending-style': (_: View, __: unknown, props: Part) =>
          flag(props.toast.transitionStatus === 'ending'),
        'data-expanded': (state: View) => flag(expanded(state)),
        'data-limited': (_: View, __: unknown, props: Part) => flag(Boolean(props.toast.limited)),
        ...typeAttr,
        'data-swiping': (state: View, _: unknown, props: Part) =>
          flag(Boolean(state.swipes[props.key]?.swiping)),
        'data-swipe-direction': (state: View, _: unknown, props: Part) =>
          state.swipes[props.key]?.direction,
      },
      on: handlers(ROOT_EVENTS, (type, event, part) =>
        runtimeOf(part.api).rootEvent(type, event, part.el, part.props),
      ),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindRoot(el as HTMLElement, part),
      state: (state: View, _: unknown, props: Part) => ({
        transitionStatus: props.toast.transitionStatus,
        expanded: expanded(state),
        limited: props.toast.limited || false,
        type: props.toast.type,
        swiping: Boolean(state.swipes[props.key]?.swiping),
        swipeDirection: state.swipes[props.key]?.direction,
      }),
    }),
    content: slot({
      props: keyProps(),
      attrs: {
        'data-expanded': (state: View) => flag(expanded(state)),
        'data-behind': (state: View, _: unknown, props: Part) =>
          flag((meta(state, props)?.visibleIndex ?? -1) > 0),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindContent(el as HTMLElement, part),
      state: (state: View, _: unknown, props: Part) => ({
        expanded: expanded(state),
        behind: (meta(state, props)?.visibleIndex ?? -1) > 0,
      }),
    }),
    title: slot({
      props: keyProps(),
      attrs: typeAttr,
      bind: (el: Element, part: any) => runtimeOf(part.api).bindLabel('titles', el, part),
      state: typeState,
    }),
    description: slot({
      props: keyProps(),
      attrs: typeAttr,
      bind: (el: Element, part: any) => runtimeOf(part.api).bindLabel('descriptions', el, part),
      state: typeState,
    }),
    action: slot({
      ...toastButton(() => {}),
      attrs: { ...buttonAttrs, ...typeAttr },
    }),
    close: slot({
      ...toastButton((part) => runtimeOf(part.api).closePress(part.props.toast.id)),
      attrs: {
        ...buttonAttrs,
        'aria-hidden': (state: View, _: unknown, props: Part) =>
          String(!expanded(state) && !state.closeFocus.is(props.key)),
        ...typeAttr,
      },
      on: {
        focus: (_: Event, part: any) => runtimeOf(part.api).closeFocus(part.props.key, true),
        blur: (_: Event, part: any) => runtimeOf(part.api).closeFocus(part.props.key, false),
      },
    }),
    positioner: slot({
      props: { ...keyProps(true), ...positionerProps() },
      attrs: {
        role: 'presentation',
        style: (state: View, _: unknown, props: Part) =>
          `${placementOf(state, props).style}--toast-index: ${indexOf(state, props)};` +
          (props.toast.transitionStatus === 'starting' ? 'transition: none;' : ''),
        'data-side': (state: View, _: unknown, props: Part) => placementOf(state, props).side,
        'data-align': (state: View, _: unknown, props: Part) => placementOf(state, props).align,
        'data-anchor-hidden': (state: View, _: unknown, props: Part) =>
          flag(placementOf(state, props).anchorHidden),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
      state: (state: View, _: unknown, props: Part) => {
        const placed = placementOf(state, props)
        return { side: placed.side, align: placed.align, anchorHidden: placed.anchorHidden }
      },
    }),
    arrow: slot({
      props: keyProps(),
      attrs: {
        'aria-hidden': 'true',
        style: (state: View, _: unknown, props: Part) =>
          state.placements[props.key]?.arrowStyle ?? 'position: absolute;',
        'data-side': (state: View, _: unknown, props: Part) => placementOf(state, props).side,
        'data-align': (state: View, _: unknown, props: Part) => placementOf(state, props).align,
        'data-uncentered': (state: View, _: unknown, props: Part) =>
          flag(state.placements[props.key]?.arrowUncentered ?? true),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindArrow(el, part),
      state: (state: View, _: unknown, props: Part) => {
        const placed = placementOf(state, props)
        return {
          side: placed.side,
          align: placed.align,
          uncentered: state.placements[props.key]?.arrowUncentered ?? true,
        }
      },
    }),
  }),
})

/** The element each part renders as; the provider renders none. */
export const toastTags = {
  viewport: 'div',
  guard: 'span',
  announcer: 'div',
  portal: 'div',
  toast: 'div',
  content: 'div',
  title: 'h2',
  description: 'p',
  action: 'button',
  close: 'button',
  positioner: 'div',
  arrow: 'div',
} as const

type Manager = Pick<ToastRuntime, 'add' | 'close' | 'update' | 'promise'>
const managers = new WeakMap<AnyInstance, Manager>()

/**
 * The provider's `add`, `close`, `update` and `promise`, the same functions for the instance's
 * life (`useToastManager`), each reaching the runtime only when called.
 */
export function toastManagerOf(instance: AnyInstance): Manager {
  let manager = managers.get(instance)
  if (!manager) {
    const api = () => instance.api as unknown as ToastRuntime
    manager = {
      add: (options) => api().add(options),
      close: (id) => api().close(id),
      update: (id, updates) => api().update(id, updates),
      promise: (promise, options) => api().promise(promise, options),
    }
    managers.set(instance, manager)
  }
  return manager
}

export const toastTree: PartTree = {
  component: 'Toast',
  root: {
    part: 'Provider',
    children: [
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Viewport',
            keep: true,
            children: [
              {
                part: 'Root',
                props: { toast: { id: 'toast', title: 'Title', description: 'Description' } },
                options: 'toast',
                children: [
                  {
                    part: 'Content',
                    children: [
                      { part: 'Title' },
                      { part: 'Description' },
                      { part: 'Action', children: ['Undo'] },
                      { part: 'Close', children: ['Close'] },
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
}
