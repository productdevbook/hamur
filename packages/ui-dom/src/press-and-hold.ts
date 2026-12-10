import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { Interval } from '@hamur/ui-utils/useInterval'
import { Timeout } from '@hamur/ui-utils/useTimeout'

const DEFAULT_TICK_DELAY = 60
const DEFAULT_START_DELAY = 400
const DEFAULT_SCROLL_DISTANCE = 8
const TOUCH_TIMEOUT = 50
const MAX_POINTER_MOVES_AFTER_TOUCH = 3

// Treat pen as touch-like to avoid forcing the software keyboard on stylus taps.
// Linux Chrome may emit "pen" historically for mouse usage due to a bug, but the touch path
// still works with minor behavioral differences.
export function isTouchLikePointerType(pointerType: string) {
  return pointerType === 'touch' || pointerType === 'pen'
}

/** What the controller reads of an event. Native events and framework wrappers both fit. */
export interface PressEventLike {
  readonly defaultPrevented: boolean
  readonly nativeEvent?: Event | undefined
  preventDefault(): void
}

export interface PressPointerEventLike extends PressEventLike {
  readonly button: number
  readonly pointerType: string
  readonly clientX: number
  readonly clientY: number
}

export interface PressClickEventLike {
  readonly defaultPrevented: boolean
  readonly detail: number
}

export interface PressAndHoldParams {
  disabled: boolean
  /**
   * Called on each tick during a hold. Return `false` to stop the auto-change sequence.
   */
  tick: (triggerEvent?: Event) => boolean
  /** Called when the hold ends via the global `pointerup` event. */
  onStop?: ((nativeEvent: PointerEvent) => void) | undefined
  /** Interval between ticks once the hold is active. @default 60 */
  tickDelay?: number | undefined
  /** Delay before the repeating ticks start after the initial hold. @default 400 */
  startDelay?: number | undefined
  /** Pointer movement distance (px) that cancels the hold and is treated as scrolling. @default 8 */
  scrollDistance?: number | undefined
  /** The anchor element used to resolve the owner window. */
  element: HTMLElement | null
}

/**
 * Press-and-hold on a button: one action on pointer down, then after a delay repeated actions at
 * a fixed interval. Handles mouse, touch and pen, including Android-specific quirks.
 */
export class PressAndHoldController {
  private readonly startTickTimeout = Timeout.create()
  private readonly tickInterval = Interval.create()
  private readonly intentionalTouchCheckTimeout = Timeout.create()

  private isPressed = false
  private movesAfterTouch = 0
  private downCoords = { x: 0, y: 0 }
  private isTouchingButton = false
  private ignoreClick = false
  private pointerType = ''
  private unsubscribeFromGlobalContextMenu: () => void = () => {}
  private unsubscribeFromGlobalPointerUp: () => void = () => {}

  constructor(private readonly getParams: () => PressAndHoldParams) {}

  /** Stops the repeat. The release listener stays so a boundary stop still reports on release. */
  stopAutoChange = () => {
    this.intentionalTouchCheckTimeout.clear()
    this.startTickTimeout.clear()
    this.tickInterval.clear()
    this.unsubscribeFromGlobalContextMenu()
    this.movesAfterTouch = 0
  }

  dispose() {
    this.stopAutoChange()
    this.unsubscribeFromGlobalPointerUp()
  }

  /** Resets the press state while the control is disabled. */
  syncDisabled(disabled: boolean) {
    if (disabled) {
      this.isPressed = false
      this.isTouchingButton = false
      this.pointerType = ''
      this.stopAutoChange()
    }
  }

  private startAutoChange(triggerNativeEvent?: Event) {
    this.stopAutoChange()

    const params = this.getParams()
    const element = params.element
    if (!element) {
      return
    }

    const win = ownerWindow(element)

    // A global context menu listener is necessary to prevent the context menu from
    // appearing when the touch is slightly outside of the element's hit area.
    this.unsubscribeFromGlobalContextMenu = addEventListener(win, 'contextmenu', (event: Event) => {
      event.preventDefault()
    })

    // The release listener stays registered through `stopAutoChange` so a hold that auto-stops at
    // a boundary (a repeat tick returning `false`) still fires `onStop` on release. Replace any
    // existing one first so a mouseleave/mouseenter cycle during a hold doesn't stack listeners
    // (which would otherwise fire `onStop` more than once on release).
    this.unsubscribeFromGlobalPointerUp()
    this.unsubscribeFromGlobalPointerUp = addEventListener(
      win,
      'pointerup',
      (event) => {
        this.isPressed = false
        this.stopAutoChange()
        this.getParams().onStop?.(event)
      },
      { once: true },
    )

    if (!params.tick(triggerNativeEvent)) {
      this.stopAutoChange()
      return
    }

    const { startDelay = DEFAULT_START_DELAY, tickDelay = DEFAULT_TICK_DELAY } = params

    this.startTickTimeout.start(startDelay, () => {
      this.tickInterval.start(tickDelay, () => {
        if (!this.getParams().tick(triggerNativeEvent)) {
          this.stopAutoChange()
        }
      })
    })
  }

  touchStart() {
    this.isTouchingButton = true
  }

  touchEnd() {
    this.isTouchingButton = false
  }

  pointerDown(event: PressPointerEventLike) {
    const params = this.getParams()
    if (event.defaultPrevented || event.button || params.disabled) {
      return
    }

    this.pointerType = event.pointerType
    this.ignoreClick = false
    this.isPressed = true
    this.downCoords = { x: event.clientX, y: event.clientY }

    const nativeEvent = event.nativeEvent ?? (event as unknown as Event)

    if (!isTouchLikePointerType(event.pointerType)) {
      event.preventDefault()
      this.startAutoChange(nativeEvent)
    } else {
      // Check if the pointerdown was intentional and not the result of a scroll or
      // pinch-zoom. In that case, we don't want to start the auto-change sequence.
      this.intentionalTouchCheckTimeout.start(TOUCH_TIMEOUT, () => {
        const moves = this.movesAfterTouch
        this.movesAfterTouch = 0
        // Only start auto-change if the touch is still pressed (prevents races
        // with pointerup occurring before the timeout fires on quick taps).
        if (this.isPressed && moves < MAX_POINTER_MOVES_AFTER_TOUCH) {
          this.startAutoChange(nativeEvent)
          this.ignoreClick = true // synthesized click after hold should be ignored
        } else {
          // No auto-change (simple tap or scroll gesture), allow the click handler
          // to perform a single action.
          this.ignoreClick = false
          this.stopAutoChange()
        }
      })
    }
  }

  pointerUp(event: { pointerType: string }) {
    // Ensure we mark the press as released for touch flows even if auto-change never
    // started, so the delayed auto-change check won't start after a quick tap.
    if (isTouchLikePointerType(event.pointerType)) {
      this.isPressed = false
    }
  }

  pointerMove(event: { pointerType: string; clientX: number; clientY: number }) {
    const params = this.getParams()
    if (params.disabled || !isTouchLikePointerType(event.pointerType) || !this.isPressed) {
      return
    }

    this.movesAfterTouch += 1

    const { x, y } = this.downCoords
    const dx = x - event.clientX
    const dy = y - event.clientY
    const scrollDistance = params.scrollDistance ?? DEFAULT_SCROLL_DISTANCE

    if (dx ** 2 + dy ** 2 > scrollDistance ** 2) {
      this.stopAutoChange()
    }
  }

  mouseEnter(event: PressEventLike) {
    if (
      event.defaultPrevented ||
      this.getParams().disabled ||
      !this.isPressed ||
      this.isTouchingButton ||
      isTouchLikePointerType(this.pointerType)
    ) {
      return
    }

    this.startAutoChange(event.nativeEvent ?? (event as unknown as Event))
  }

  mouseLeave() {
    if (this.isTouchingButton) {
      return
    }

    this.stopAutoChange()
  }

  /** Local fallback for the window `pointerup` listener, which an ancestor can stop. */
  mouseUp() {
    if (this.isTouchingButton) {
      return
    }

    this.stopAutoChange()
  }

  /**
   * Whether the `click` handler should be skipped: mouse clicks are already handled by
   * `pointerdown`, and browsers fire a synthesized click after a touch hold.
   */
  shouldSkipClick(event: PressClickEventLike): boolean {
    if (event.defaultPrevented) {
      return true
    }
    if (isTouchLikePointerType(this.pointerType)) {
      return this.ignoreClick
    }
    return event.detail !== 0
  }
}
