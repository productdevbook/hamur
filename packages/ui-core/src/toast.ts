import { getDisplacement } from './swipe'
import type { SwipeDirection, SwipePoint } from './swipe'

// The toast list: the state, which toasts count against the limit, their order and offsets, the
// promise options, the manager that lives outside components, and the swipe gesture of one toast.

export type ToastSwipeDirection = SwipeDirection

/** What the toast list reads of a toast; the adapters' toast objects extend it. */
export interface ToastLike {
  id: string
  /** Incremented on every update, so a toast that updated while closing can be told apart. */
  updateKey: number
  transitionStatus?: 'starting' | 'ending' | undefined
  height?: number | undefined
  limited?: boolean | undefined
  timeout?: number | undefined
  type?: string | undefined
  onRemove?: (() => void) | undefined
  onClose?: (() => void) | undefined
  ref?: { current: HTMLElement | null | undefined } | undefined
}

export interface ToastMetadata<T extends ToastLike = ToastLike> {
  value: T
  domIndex: number
  visibleIndex: number
  offsetY: number
}

export interface ToastState<T extends ToastLike = ToastLike> {
  toasts: T[]
  toastMetadata: Map<string, ToastMetadata<T>>
  hovering: boolean
  focused: boolean
  timeout: number
  limit: number
  isWindowFocused: boolean
  viewport: HTMLElement | null
  prevFocusElement: HTMLElement | null
}

export const TOAST_SWIPE_THRESHOLD = 40
export const TOAST_REVERSE_CANCEL_THRESHOLD = 10
export const TOAST_OPPOSITE_DIRECTION_DAMPING_FACTOR = 0.5
export const TOAST_MIN_DRAG_THRESHOLD = 1

/** The index, the visible index (ending toasts have none) and the stacked offset of each toast. */
export function createToastMetadata<T extends ToastLike>(toasts: T[]) {
  const metadata = new Map<string, ToastMetadata<T>>()
  let visibleIndex = 0
  let offsetY = 0

  toasts.forEach((toast, toastIndex) => {
    const isEnding = toast.transitionStatus === 'ending'
    metadata.set(toast.id, {
      value: toast,
      domIndex: toastIndex,
      visibleIndex: isEnding ? -1 : visibleIndex,
      offsetY,
    })

    offsetY += toast.height || 0

    if (!isEnding) {
      visibleIndex += 1
    }
  })

  return metadata
}

/**
 * Marks the active (non-ending) toasts beyond `limit` as limited. Callers pass toasts in
 * newest-first order, so the newest `limit` toasts stay visible and the rest are flagged. Returns
 * the same toast reference when its `limited` flag is unchanged to avoid unnecessary re-renders.
 */
export function applyLimited<T extends ToastLike>(toasts: T[], limit: number): T[] {
  let activeIndex = 0
  return toasts.map((toast) => {
    if (toast.transitionStatus === 'ending') {
      return toast
    }
    const limited = activeIndex >= limit
    activeIndex += 1
    return toast.limited === limited ? toast : { ...toast, limited }
  })
}

export function createToastSelectors<T extends ToastLike>() {
  return {
    toasts: (state: ToastState<T>) => state.toasts,
    isEmpty: (state: ToastState<T>) => state.toasts.length === 0,
    toast: (state: ToastState<T>, id: string) => state.toastMetadata.get(id)?.value,
    toastIndex: (state: ToastState<T>, id: string) => state.toastMetadata.get(id)?.domIndex ?? -1,
    toastOffsetY: (state: ToastState<T>, id: string) => state.toastMetadata.get(id)?.offsetY ?? 0,
    toastVisibleIndex: (state: ToastState<T>, id: string) =>
      state.toastMetadata.get(id)?.visibleIndex ?? -1,
    focused: (state: ToastState<T>) => state.focused,
    expanded: (state: ToastState<T>) => state.hovering || state.focused,
    expandedOrOutOfFocus: (state: ToastState<T>) =>
      state.hovering || state.focused || !state.isWindowFocused,
    prevFocusElement: (state: ToastState<T>) => state.prevFocusElement,
  }
}

/** The options of a promise toast phase: a string is the description, a function gets the result. */
export function resolvePromiseOptions<Options extends object, Result>(
  options: string | Options | ((result: Result) => string | Options),
  result?: Result,
): Options {
  if (typeof options === 'string') {
    return { description: options } as unknown as Options
  }

  if (typeof options === 'function') {
    const resolvedOptions = options(result as Result)
    return typeof resolvedOptions === 'string'
      ? ({ description: resolvedOptions } as unknown as Options)
      : resolvedOptions
  }

  return options
}

export interface ToastManagerEvent {
  action: 'add' | 'close' | 'update' | 'promise'
  options: any
}

export interface ToastManagerCore {
  ' subscribe': (listener: (data: ToastManagerEvent) => void) => () => void
  add: (options: { id?: string | undefined }) => string
  close: (id?: string) => void
  update: (id: string, updates: unknown) => void
  promise: <Value>(promiseValue: Promise<Value>, options: object) => Promise<Value>
}

/**
 * Creates a toast manager: it lives outside components and forwards calls to the provider that
 * subscribed to it. `generateId` makes the id of a toast added without one.
 */
export function createToastManagerCore(generateId: () => string): ToastManagerCore {
  const listeners = new Set<(data: ToastManagerEvent) => void>()

  function emit(data: ToastManagerEvent) {
    listeners.forEach((listener) => listener(data))
  }

  return {
    // This should be private aside from ToastProvider needing to access it.
    // https://x.com/drosenwasser/status/1816947740032872664
    ' subscribe': function subscribe(listener: (data: ToastManagerEvent) => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    add(options) {
      const id = options.id || generateId()
      emit({
        action: 'add',
        options: { ...options, id, transitionStatus: 'starting' },
      })

      return id
    },

    close(id) {
      emit({ action: 'close', options: { id } })
    },

    update(id, updates) {
      emit({ action: 'update', options: { id, updates } })
    },

    promise(promiseValue, options) {
      let handledPromise = promiseValue

      emit({
        action: 'promise',
        options: {
          ...options,
          promise: promiseValue,
          setPromise(promise: typeof promiseValue) {
            handledPromise = promise
          },
        },
      })

      return handledPromise
    },
  }
}

function damp(delta: number) {
  return delta > 0
    ? delta ** TOAST_OPPOSITE_DIRECTION_DAMPING_FACTOR
    : -(Math.abs(delta) ** TOAST_OPPOSITE_DIRECTION_DAMPING_FACTOR)
}

/** Damps the deltas that go against the swipeable directions. */
export function applyToastDamping(
  deltaX: number,
  deltaY: number,
  directions: readonly SwipeDirection[],
): SwipePoint {
  const dampX =
    (deltaX > 0 && !directions.includes('right')) || (deltaX < 0 && !directions.includes('left'))
  const dampY =
    (deltaY > 0 && !directions.includes('down')) || (deltaY < 0 && !directions.includes('up'))

  return {
    x: dampX ? damp(deltaX) : deltaX,
    y: dampY ? damp(deltaY) : deltaY,
  }
}

export interface ToastSwipeMoveResult {
  /** The drag offset after the move (the initial transform plus the damped delta). */
  dragOffset: SwipePoint
  /** The direction to report, when this move chose or confirmed one. */
  swipeDirection: SwipeDirection | undefined
}

export type ToastSwipeEndResult =
  | { type: 'cancel' }
  | { type: 'dismiss'; direction: SwipeDirection }
  | { type: 'settle' }

/**
 * The state of one toast's swipe gesture: the drag origin and baseline, the direction the user
 * intends, whether it was a real swipe, the axis lock when both axes are swipeable, and a change of
 * mind. Feed it the pointer samples; it returns the drag offset and the final decision.
 */
export class ToastSwipeTracker {
  initialTransform = { x: 0, y: 0, scale: 1 }
  dragOffset: SwipePoint = { x: 0, y: 0 }
  intendedDirection: SwipeDirection | undefined = undefined
  cancelled = false

  private dragStart: SwipePoint = { x: 0, y: 0 }
  private baseline: SwipePoint = { x: 0, y: 0 }
  private maxDisplacement = 0
  private isFirstMove = false
  private isRealSwipe = false
  private lockedDirection: 'horizontal' | 'vertical' | null = null

  start(point: SwipePoint, transform: { x: number; y: number; scale: number }) {
    this.cancelled = false
    this.intendedDirection = undefined
    this.maxDisplacement = 0
    this.dragStart = point
    this.baseline = point
    this.initialTransform = transform
    this.dragOffset = { x: transform.x, y: transform.y }
    this.isFirstMove = true
    this.isRealSwipe = false
    this.lockedDirection = null
  }

  /** Forgets the gesture, e.g. when a retained toast element starts a new lifecycle. */
  reset() {
    this.start({ x: 0, y: 0 }, { x: 0, y: 0, scale: 1 })
    this.isFirstMove = false
  }

  move(
    sample: { clientX: number; clientY: number; movementX: number; movementY: number },
    directions: readonly SwipeDirection[],
  ): ToastSwipeMoveResult {
    const { clientX, clientY, movementX, movementY } = sample

    if (this.isFirstMove) {
      // Adjust the starting position to the current position on the first move
      // to account for the delay between pointerdown and the first pointermove on iOS.
      this.dragStart = { x: clientX, y: clientY }
      this.isFirstMove = false
    }

    if (
      (movementY < 0 && clientY > this.baseline.y) ||
      (movementY > 0 && clientY < this.baseline.y)
    ) {
      this.baseline = { x: this.baseline.x, y: clientY }
    }

    if (
      (movementX < 0 && clientX > this.baseline.x) ||
      (movementX > 0 && clientX < this.baseline.x)
    ) {
      this.baseline = { x: clientX, y: this.baseline.y }
    }

    const deltaX = clientX - this.dragStart.x
    const deltaY = clientY - this.dragStart.y
    const cancelDeltaY = clientY - this.baseline.y
    const cancelDeltaX = clientX - this.baseline.x

    const hasHorizontal = directions.includes('left') || directions.includes('right')
    const hasVertical = directions.includes('up') || directions.includes('down')

    if (!this.isRealSwipe) {
      const movementDistance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
      if (movementDistance >= TOAST_MIN_DRAG_THRESHOLD) {
        this.isRealSwipe = true
        // Locking is only meaningful when both axes are swipeable; otherwise the single axis
        // already constrains the gesture.
        if (hasHorizontal && hasVertical) {
          this.lockedDirection = Math.abs(deltaX) > Math.abs(deltaY) ? 'horizontal' : 'vertical'
        }
      }
    }

    let swipeDirection: SwipeDirection | undefined
    if (!this.intendedDirection) {
      let candidate: SwipeDirection | undefined
      if (this.lockedDirection === 'vertical') {
        if (deltaY > 0) {
          candidate = 'down'
        } else if (deltaY < 0) {
          candidate = 'up'
        }
      } else if (this.lockedDirection === 'horizontal') {
        if (deltaX > 0) {
          candidate = 'right'
        } else if (deltaX < 0) {
          candidate = 'left'
        }
      } else if (Math.abs(deltaX) >= Math.abs(deltaY)) {
        candidate = deltaX > 0 ? 'right' : 'left'
      } else {
        candidate = deltaY > 0 ? 'down' : 'up'
      }

      if (candidate && directions.includes(candidate)) {
        this.intendedDirection = candidate
        this.maxDisplacement = getDisplacement(candidate, deltaX, deltaY)
        swipeDirection = candidate
      }
    } else {
      const direction = this.intendedDirection
      const currentDisplacement = getDisplacement(direction, cancelDeltaX, cancelDeltaY)

      if (currentDisplacement > TOAST_SWIPE_THRESHOLD) {
        this.cancelled = false
        swipeDirection = direction
      } else if (
        !(directions.includes('left') && directions.includes('right')) &&
        !(directions.includes('up') && directions.includes('down')) &&
        this.maxDisplacement - currentDisplacement >= TOAST_REVERSE_CANCEL_THRESHOLD
      ) {
        // Mark that a change-of-mind has occurred
        this.cancelled = true
      }
    }

    const dampedDelta = applyToastDamping(deltaX, deltaY, directions)
    let newOffsetX = this.initialTransform.x
    let newOffsetY = this.initialTransform.y

    if (this.lockedDirection !== 'vertical' && hasHorizontal) {
      newOffsetX += dampedDelta.x
    }

    if (this.lockedDirection !== 'horizontal' && hasVertical) {
      newOffsetY += dampedDelta.y
    }

    this.dragOffset = { x: newOffsetX, y: newOffsetY }
    return { dragOffset: this.dragOffset, swipeDirection }
  }

  /** What the release does: a cancel (pointercancel or a change of mind), a dismiss, or a settle. */
  end(directions: readonly SwipeDirection[], pointerCancelled: boolean): ToastSwipeEndResult {
    this.isRealSwipe = false
    this.lockedDirection = null

    if (pointerCancelled || this.cancelled) {
      this.dragOffset = { x: this.initialTransform.x, y: this.initialTransform.y }
      return { type: 'cancel' }
    }

    const deltaX = this.dragOffset.x - this.initialTransform.x
    const deltaY = this.dragOffset.y - this.initialTransform.y

    for (const direction of directions) {
      if (getDisplacement(direction, deltaX, deltaY) > TOAST_SWIPE_THRESHOLD) {
        return { type: 'dismiss', direction }
      }
    }

    this.dragOffset = { x: this.initialTransform.x, y: this.initialTransform.y }
    return { type: 'settle' }
  }
}
