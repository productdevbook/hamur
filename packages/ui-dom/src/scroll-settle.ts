import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { Timeout } from './popups/timeout'

/** Where `scrollend` is missing, a scroll has settled this long after its last `scroll` event. */
export const SCROLL_SETTLE_TIMEOUT = 100

export interface ScrollSettleParams {
  /** A `scroll` event. Return `false` for one that starts or continues nothing. */
  onScroll(event: Event): boolean
  /** Whether a scroll is in progress that a `scrollend` settles. */
  isScrolling(): boolean
  /** The scroll has settled; without an event when the timer decided it. */
  onSettle(event: Event | undefined): void
  /**
   * Whether the timer runs beside `scrollend`: for a scroll a script started, in case the browser
   * ends it without the event.
   */
  isForced?: (() => boolean) | undefined
  /** Whether the timer waits while a finger rests on the scroller. `false` by default. */
  waitsForTouch?: boolean | undefined
}

/**
 * Tells when a scroller has settled: at its `scrollend`, or `SCROLL_SETTLE_TIMEOUT` after its last
 * `scroll` event in a browser without one.
 */
export class ScrollSettleDetector {
  private target: Element | Document | null = null
  private stops: (() => void)[] = []
  private readonly timeout = new Timeout()
  private readonly touches = new Set<number>()
  private held = false

  constructor(private readonly params: ScrollSettleParams) {}

  /** The scroller, or the document for the page's scroll; `null` lets go of it. */
  observe(target: Element | Document | null) {
    if (target === this.target) return
    for (const stop of this.stops.splice(0)) stop()
    this.clear()
    this.touches.clear()
    this.target = target
    if (!target) return
    this.stops.push(
      addEventListener(target, 'scroll', this.handleScroll),
      addEventListener(target, 'scrollend', this.handleScrollEnd),
    )
    if (this.params.waitsForTouch) {
      this.stops.push(
        addEventListener(target, 'touchstart', this.handleTouchStart, { passive: true }),
        addEventListener(target, 'touchend', this.handleTouchEnd),
        addEventListener(target, 'touchcancel', this.handleTouchEnd),
      )
    }
  }

  /**
   * Waits for the scroll in progress to settle: for `scrollend`, or on the timer where it is
   * missing. `forced` starts the timer either way, until the next `scroll` event.
   */
  wait(forced = false) {
    this.held = false
    if (forced || !this.supportsScrollEnd()) {
      this.timeout.start(SCROLL_SETTLE_TIMEOUT, this.handleTimeout)
    } else {
      this.timeout.clear()
    }
  }

  /** Drops the timer. */
  clear() {
    this.held = false
    this.timeout.clear()
  }

  private supportsScrollEnd() {
    return this.target !== null && 'onscrollend' in this.target
  }

  private settle(event?: Event) {
    this.clear()
    this.params.onSettle(event)
  }

  private handleTimeout = () => {
    if (this.touches.size > 0) this.held = true
    else this.settle()
  }

  private handleScroll = (event: Event) => {
    if (this.params.onScroll(event)) this.wait(this.params.isForced?.())
  }

  private handleScrollEnd = (event: Event) => {
    if (this.params.isScrolling()) this.settle(event)
  }

  private handleTouchStart = (event: Event) => {
    for (const touch of Array.from((event as TouchEvent).changedTouches)) {
      this.touches.add(touch.identifier)
    }
  }

  private handleTouchEnd = (event: Event) => {
    for (const touch of Array.from((event as TouchEvent).changedTouches)) {
      this.touches.delete(touch.identifier)
    }
    if (this.held && this.touches.size === 0) this.wait(true)
  }
}
