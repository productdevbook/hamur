import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from './popups/timeout'
import { isTouchLikePointerType } from './press-and-hold'

export const LONG_PRESS_DELAY = 500
export const LONG_PRESS_MOVE_TOLERANCE = 10
/** How long after its pointer went up a press still answers for a `click` and a `contextmenu`. */
const AFTERMATH_DURATION = 500

const DEFAULT_POINTER_TYPES: readonly string[] = ['touch', 'pen']

export type LongPressState = 'idle' | 'pressing' | 'held'

export type LongPressEndReason = 'release' | 'move' | 'scroll' | 'multi-touch' | 'cancel'

export interface LongPressDetails {
  /** Where the pointer went down, in client coordinates. */
  x: number
  y: number
  pointerType: string
  /** The `pointerdown`, or the platform's `contextmenu` when that came before the delay. */
  event: PointerEvent | MouseEvent
}

export interface LongPressEndDetails {
  reason: LongPressEndReason
  /** Whether the press lasted long enough. */
  held: boolean
  /** Whether the pointer was released over the element; `false` for every other reason. */
  inside: boolean
  event: Event | undefined
}

export interface LongPressParams {
  element: Element | null
  disabled?: boolean | undefined
  /** How long the pointer stays down, in ms. @default 500 */
  delay?: number | undefined
  /** The distance in px the pointer may move before the delay. @default 10 */
  moveTolerance?: number | undefined
  /** @default ['touch', 'pen'] */
  pointerTypes?: readonly string[] | undefined
  onPressStart?: ((details: LongPressDetails) => void) | undefined
  /** Called once per press. */
  onLongPress: (details: LongPressDetails) => void
  /** Called once per started press, held or not. */
  onPressEnd?: ((details: LongPressEndDetails) => void) | undefined
}

/** A native `pointerdown`, or a framework's event wrapping one. */
export type LongPressEventLike = PointerEvent | { readonly nativeEvent: PointerEvent }

interface Press {
  readonly down: PointerEvent
  readonly details: LongPressDetails
  readonly document: Document
  readonly element: Element
  readonly listeners: AbortController
  held: boolean
}

const claimedPresses = new WeakSet<Event>()
const pressContextMenus = new WeakSet<Event>()

function takeContextMenu(event: Event) {
  event.preventDefault()
  pressContextMenus.add(event)
}

/** Whether a `click` or `contextmenu` comes from the pointer that `down` pressed. */
function isSamePointer(down: PointerEvent, event: MouseEvent) {
  const { pointerType } = event as Partial<PointerEvent>
  if (pointerType !== undefined) {
    return pointerType === down.pointerType
  }
  // Older browsers send a `MouseEvent`, which does not name its pointer.
  return (
    event.type === 'click' ||
    Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) <=
      LONG_PRESS_MOVE_TOLERANCE
  )
}

function isPointInside(element: Element, event: PointerEvent) {
  const rect = element.getBoundingClientRect()
  return (
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom
  )
}

/**
 * One action after a pointer stays down for `delay`. The innermost controller takes the press. It
 * listens on the document only from `pointerdown` until shortly after the pointer went up, for the
 * `click` and the `contextmenu` that belong to the press.
 */
export class LongPressController {
  private readonly timeout = new Timeout()
  private press: Press | null = null
  private aftermath: AbortController | null = null
  private readonly aftermathTimeout = new Timeout()
  private lastDown: PointerEvent | null = null

  constructor(private readonly getParams: () => LongPressParams) {}

  get state(): LongPressState {
    if (!this.press) {
      return 'idle'
    }
    return this.press.held ? 'held' : 'pressing'
  }

  /**
   * For a listener on the window, which the event reaches after every handler of the element: sees the
   * presses its content keeps for itself too.
   */
  trackPointerDown(event: PointerEvent) {
    this.lastDown = event.button === 0 && isTouchLikePointerType(event.pointerType) ? event : null
  }

  /** Whether a `contextmenu` belongs to a press a controller handled or the content kept. */
  ignoresContextMenu(event: MouseEvent) {
    const down = this.lastDown
    return (
      pressContextMenus.has(event) ||
      (down !== null && !claimedPresses.has(down) && isSamePointer(down, event))
    )
  }

  onPointerDown = (eventLike: LongPressEventLike) => {
    const event = 'nativeEvent' in eventLike ? eventLike.nativeEvent : eventLike
    const params = this.getParams()
    if (
      params.disabled ||
      !params.element ||
      event.defaultPrevented ||
      event.button !== 0 ||
      !event.isPrimary ||
      !(params.pointerTypes ?? DEFAULT_POINTER_TYPES).includes(event.pointerType) ||
      claimedPresses.has(event)
    ) {
      return
    }
    claimedPresses.add(event)
    this.end('cancel', event)
    this.clearAftermath()

    const doc = ownerDocument(params.element)
    const press: Press = {
      down: event,
      details: {
        x: event.clientX,
        y: event.clientY,
        pointerType: event.pointerType,
        event,
      },
      document: doc,
      element: params.element,
      listeners: new AbortController(),
      held: false,
    }
    this.press = press
    this.listen(press)
    this.timeout.start(params.delay ?? LONG_PRESS_DELAY, () => this.hold(event))
    params.onPressStart?.(press.details)
  }

  /** Ends the press, such as when the control becomes disabled. */
  cancel = () => {
    this.end('cancel', undefined)
  }

  dispose() {
    this.cancel()
    this.clearAftermath()
  }

  private listen(press: Press) {
    const { document: doc, element, down } = press
    const { signal } = press.listeners
    const touchLike = isTouchLikePointerType(down.pointerType)
    const capture = { capture: true, signal }

    doc.addEventListener(
      'pointermove',
      (event) => {
        if (press.held || event.pointerId !== down.pointerId) {
          return
        }
        const distance = Math.hypot(
          event.clientX - press.details.x,
          event.clientY - press.details.y,
        )
        if (distance > (this.getParams().moveTolerance ?? LONG_PRESS_MOVE_TOLERANCE)) {
          this.abandon('move', event)
        }
      },
      capture,
    )
    doc.addEventListener(
      'pointerup',
      (event) => {
        if (event.pointerId === down.pointerId) {
          this.end('release', event)
        }
      },
      capture,
    )
    doc.addEventListener(
      'pointercancel',
      (event) => {
        if (event.pointerId === down.pointerId) {
          this.end('cancel', event)
        }
      },
      capture,
    )
    doc.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary && event.pointerType === down.pointerType) {
          // A new first pointer of the same type: the release of this one got lost.
          this.end('cancel', event)
        } else if (!press.held) {
          this.abandon('multi-touch', event)
        }
      },
      capture,
    )
    doc.addEventListener(
      'scroll',
      (event) => {
        const target = getTarget(event)
        if (!press.held && (target === doc || contains(target as Element | null, element))) {
          this.abandon('scroll', event)
        }
      },
      { ...capture, passive: true },
    )
    doc.addEventListener(
      'contextmenu',
      (event) => {
        if (!touchLike) {
          this.end('cancel', event)
        } else if (!press.held && isSamePointer(down, event)) {
          takeContextMenu(event)
          this.hold(event)
        } else if (!press.held) {
          this.abandon('cancel', event)
        }
      },
      capture,
    )
    doc.addEventListener(
      'selectstart',
      (event) => {
        if ((touchLike || press.held) && contains(element, getTarget(event) as Element | null)) {
          event.preventDefault()
        }
      },
      capture,
    )
    doc.addEventListener(
      'keydown',
      (event) => {
        if (
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          event.isComposing ||
          event.keyCode === 229
        ) {
          return
        }
        if (press.held) {
          // What the hold opened closes on this key itself.
          this.end('cancel', event)
          return
        }
        event.preventDefault()
        event.stopPropagation()
        this.abandon('cancel', event)
      },
      capture,
    )
    doc.addEventListener(
      'visibilitychange',
      (event) => {
        if (doc.visibilityState === 'hidden') {
          this.end('cancel', event)
        }
      },
      { signal },
    )
    ownerWindow(element).addEventListener('blur', (event) => this.end('cancel', event), { signal })
    if (down.pointerType === 'touch') {
      // Only a listener that was there when the touch began can stop the scroll after the hold.
      doc.addEventListener(
        'touchmove',
        (event) => {
          if (press.held && event.cancelable) {
            event.preventDefault()
          }
        },
        { ...capture, passive: false },
      )
    }
  }

  private hold(event: PointerEvent | MouseEvent) {
    const press = this.press
    if (!press || press.held) {
      return
    }
    const params = this.getParams()
    if (params.disabled) {
      this.end('cancel', undefined)
      return
    }
    this.timeout.clear()
    press.held = true
    this.watchAftermath(press, true)
    params.onLongPress({ ...press.details, event })
  }

  /** Ends a press while its pointer may still be down: the platform's long press must not follow. */
  private abandon(reason: LongPressEndReason, event: Event) {
    const press = this.press
    if (press && !press.held && isTouchLikePointerType(press.down.pointerType)) {
      this.watchAftermath(press, false)
    }
    this.end(reason, event)
  }

  private end(reason: LongPressEndReason, event: Event | undefined) {
    const press = this.press
    if (!press) {
      return
    }
    this.press = null
    this.timeout.clear()
    press.listeners.abort()
    this.getParams().onPressEnd?.({
      reason,
      held: press.held,
      inside: reason === 'release' && isPointInside(press.element, event as PointerEvent),
      event,
    })
  }

  private watchAftermath({ document: doc, down }: Press, swallowClick: boolean) {
    this.clearAftermath()
    const aftermath = new AbortController()
    this.aftermath = aftermath
    const options = { capture: true, signal: aftermath.signal }
    let isDown = true
    const handleRelease = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) {
        isDown = false
        this.aftermathTimeout.start(AFTERMATH_DURATION, this.clearAftermath)
      }
    }
    doc.addEventListener('pointerup', handleRelease, options)
    doc.addEventListener('pointercancel', handleRelease, options)
    doc.addEventListener(
      'contextmenu',
      (event) => {
        if (isSamePointer(down, event)) {
          takeContextMenu(event)
        }
      },
      options,
    )
    if (swallowClick) {
      doc.addEventListener(
        'click',
        (event) => {
          // A keyboard, a screen reader or a script clicks without a press.
          if (event.detail === 0 || !isSamePointer(down, event)) {
            return
          }
          event.preventDefault()
          event.stopImmediatePropagation()
          this.clearAftermath()
        },
        options,
      )
    }
    doc.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary && (!isDown || event.pointerType === down.pointerType)) {
          this.clearAftermath()
        }
      },
      options,
    )
  }

  private clearAftermath = () => {
    this.aftermathTimeout.clear()
    this.aftermath?.abort()
    this.aftermath = null
  }
}
