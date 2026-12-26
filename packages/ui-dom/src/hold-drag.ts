import { isComposingKeyEvent } from '@hamur/ui-core/hotkeys'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { Frame, Timeout } from './popups/timeout'
import { isTouchLikePointerType } from './press-and-hold'

export class DragOwner {
  private readonly controller = new AbortController()
  readonly signal = this.controller.signal

  constructor(readonly pointerId: number) {}

  abort() {
    this.controller.abort()
  }

  owns(event: Pick<PointerEvent, 'pointerId'>) {
    return event.pointerId === this.pointerId
  }

  capture(element: Element, cancel: (event: PointerEvent) => void) {
    const { pointerId, signal } = this
    const doc = ownerDocument(element)
    doc.addEventListener(
      'lostpointercapture',
      (event) => {
        if (event.target === doc && !element.isConnected && this.owns(event)) cancel(event)
      },
      { signal },
    )
    element.addEventListener(
      'lostpointercapture',
      (event) => {
        if (event.target === element && this.owns(event as PointerEvent))
          cancel(event as PointerEvent)
      },
      { signal },
    )
    try {
      element.setPointerCapture(pointerId)
      signal.onabort = () => {
        if (element.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId)
      }
    } catch {
      // Synthetic events may have no active pointer.
    }
  }
}

export function followDrag<E extends PointerEvent | TouchEvent>(
  target: Document | Element | Window,
  signal: AbortSignal,
  move: (event: E) => void,
  release: (event: E) => void,
  cancel = release,
  capture: boolean | 'touch' = false,
) {
  const touch = capture === 'touch'
  const options = touch ? { passive: true } : capture
  const listen = (type: string, handler: (event: E) => void) => {
    signal.addEventListener(
      'abort',
      addEventListener(target, type, handler as EventListener, options),
    )
  }
  listen(touch ? 'touchmove' : 'pointermove', move)
  listen(touch ? 'touchend' : 'pointerup', release)
  listen(touch ? 'touchcancel' : 'pointercancel', cancel)
}

/** A finger that moves farther than this before the hold is over scrolls instead. */
export const HOLD_DRAG_DISTANCE = 8

/** One pointer from its press to its release, with what the component keeps about it (`Data`). */
export type HoldDragGesture<Data extends object = object> = Data & {
  readonly pointerId: number
  readonly capture: Element
  readonly touch: boolean
  /** Whether the drag waits for the hold: a press that may turn out to be a scroll. */
  readonly needsHold: boolean
  held: boolean
  started: boolean
  /** Escape ended the drag; the pointer is still down and its moves are ignored. */
  canceled: boolean
  readonly startX: number
  readonly startY: number
  lastX: number
  lastY: number
}

export interface HoldDragParams<Data extends object = object> {
  /** How long a press that needs a hold is held before it drags, in ms. */
  holdDelay(): number
  /** The CSS px a press moves before it drags; `0` starts at the press, or when the hold is over. */
  threshold: number
  holdDistance?: number | undefined
  onStart?: ((gesture: HoldDragGesture<Data>) => void) | undefined
  /** The pointer moved while dragging, its start included. */
  onMove(gesture: HoldDragGesture<Data>): void
  /** Each frame while dragging: where the component scrolls and follows a scroll. */
  onFrame?: ((gesture: HoldDragGesture<Data>) => void) | undefined
  /** The gesture is over, for any reason; before `onRelease` and `onCancel`. */
  onEnd?: ((gesture: HoldDragGesture<Data>) => void) | undefined
  /** The pointer was released, a press that never dragged and one Escape ended included. */
  onRelease(gesture: HoldDragGesture<Data>, event: PointerEvent): void
  /** The browser took the pointer: `pointercancel`, or a drag that lost its capture. */
  onCancel(gesture: HoldDragGesture<Data>, event: PointerEvent): void
  /** Escape while dragging. */
  onEscape(gesture: HoldDragGesture<Data>, event: KeyboardEvent): void
}

/**
 * A drag that leaves scrolling to the finger: a mouse drags at once, a touch or pen press that
 * needs a hold drags after it, and moving before then ends the gesture, so the page scrolls. Holds
 * the pointer capture, the text selection and the touch scrolling back while it drags. One gesture
 * at a time; the component decides which press starts one and what it does.
 */
export class HoldDrag<Data extends object = object> {
  /** The gesture going on. */
  gesture: HoldDragGesture<Data> | null = null
  private readonly holdTimeout = new Timeout()
  private readonly frame = new Frame()
  private listeners: DragOwner | null = null

  constructor(private readonly params: HoldDragParams<Data>) {}

  start(
    event: PointerEvent,
    { capture, needsHold, data }: { capture: Element; needsHold: boolean; data: Data },
  ) {
    if (this.gesture) return
    const touch = isTouchLikePointerType(event.pointerType)
    const gesture = {
      ...data,
      pointerId: event.pointerId,
      capture,
      touch,
      needsHold: touch && needsHold,
      held: false,
      started: false,
      canceled: false,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
    } as HoldDragGesture<Data>
    this.gesture = gesture
    this.listeners = new DragOwner(event.pointerId)
    const { signal } = this.listeners
    const doc = ownerDocument(capture)
    followDrag(doc, signal, this.handleMove, this.handleEnd)
    this.listeners.capture(capture, this.handleEnd)
    doc.addEventListener('keydown', this.handleKeyDown, { signal, capture: true })
    doc.addEventListener('selectstart', this.handleSelectStart, { signal })
    if (touch) {
      doc.addEventListener('touchmove', this.handleTouchMove, { signal, passive: false })
    }
    if (gesture.needsHold) {
      this.holdTimeout.start(this.params.holdDelay(), () => {
        if (this.gesture !== gesture) return
        gesture.held = true
        if (this.params.threshold === 0) this.begin(gesture)
      })
    } else if (this.params.threshold === 0) {
      this.begin(gesture)
    }
  }

  /** Ends the gesture without a release: neither `onRelease` nor `onCancel` runs. */
  end() {
    const { gesture } = this
    if (!gesture) return
    this.listeners?.abort()
    this.listeners = null
    this.holdTimeout.clear()
    this.frame.cancel()
    this.gesture = null
    this.params.onEnd?.(gesture)
  }

  /** Keeps the pointer's moves from dragging until it is released, as Escape does. */
  cancel() {
    if (!this.gesture) return
    this.gesture.canceled = true
    this.frame.cancel()
  }

  /**
   * Listens on `element` for as long as it is bound, not only from the press: a browser that
   * settles whether a touch scrolls when it starts does not let a later listener stop it. Keeps the
   * long-press menu closed during the drag too.
   */
  watchTouch(element: Element) {
    const stops = [
      addEventListener(element as HTMLElement, 'touchmove', this.handleTouchMove, {
        passive: false,
      }),
      addEventListener(element as HTMLElement, 'contextmenu', (event) => {
        if (this.isHoldingTouch()) event.preventDefault()
      }),
    ]
    return () => {
      for (const stop of stops) stop()
    }
  }

  private isHoldingTouch() {
    const { gesture } = this
    return Boolean(gesture?.touch && !gesture.canceled && (gesture.held || gesture.started))
  }

  private begin(gesture: HoldDragGesture<Data>) {
    gesture.started = true
    this.params.onStart?.(gesture)
    if (this.gesture !== gesture) return
    this.frame.request(this.tick)
    this.params.onMove(gesture)
  }

  private readonly tick = () => {
    const { gesture } = this
    if (!gesture?.started || gesture.canceled) return
    this.params.onFrame?.(gesture)
    if (this.gesture === gesture && !gesture.canceled) this.frame.request(this.tick)
  }

  private readonly handleMove = (event: PointerEvent) => {
    const { gesture } = this
    if (!gesture || !this.listeners?.owns(event) || gesture.canceled) return
    gesture.lastX = event.clientX
    gesture.lastY = event.clientY
    const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY)
    if (gesture.needsHold && !gesture.held) {
      // The finger moved first: the gesture belongs to scrolling.
      if (distance > (this.params.holdDistance ?? HOLD_DRAG_DISTANCE)) this.end()
      return
    }
    if (gesture.started) {
      this.params.onMove(gesture)
    } else if (distance >= this.params.threshold) {
      this.begin(gesture)
    }
  }

  private readonly handleEnd = (event: PointerEvent) => {
    const { gesture } = this
    if (!gesture || !this.listeners?.owns(event)) return
    this.end()
    if (event.type === 'pointerup') this.params.onRelease(gesture, event)
    else this.params.onCancel(gesture, event)
  }

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    const { gesture } = this
    if (event.key !== 'Escape' || !gesture?.started || gesture.canceled) return
    if (event.defaultPrevented || isComposingKeyEvent(event)) return
    event.preventDefault()
    event.stopPropagation()
    this.cancel()
    this.params.onEscape(gesture, event)
  }

  private readonly handleSelectStart = (event: Event) => {
    if (this.gesture?.started && !this.gesture.canceled) event.preventDefault()
  }

  private readonly handleTouchMove = (event: TouchEvent) => {
    if (
      event.cancelable &&
      this.isHoldingTouch() &&
      event.composedPath().includes(this.gesture!.capture)
    )
      event.preventDefault()
  }
}
