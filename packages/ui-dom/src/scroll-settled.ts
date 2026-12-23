import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { Timeout } from './popups/timeout'
import { isPageScroller, watchScroll } from './scroll-direction'

/** The ms without a `scroll` event after which a scroll has settled where no `scrollend` tells. */
export const SCROLL_SETTLED_TIMEOUT = 100

// Firefox reports a smooth scroll of a busy page with gaps longer than the timeout.
const LOST_SCROLL_END_TIMEOUT = 1000

export interface ScrollSettledWatch {
  /** A scroll may be about to start: settles after the timeout too, when nothing scrolls. */
  expect(): void
  dispose(): void
}

/**
 * Calls `onSettled` each time a scroll of `scroller` has ended: with its `scrollend`, else once no
 * `scroll` came for the timeout. After `expect()` it can also be told before a scroll that starts
 * late.
 */
export function watchScrollSettled(
  scroller: Element,
  onSettled: (event?: Event) => void,
): ScrollSettledWatch {
  const target: EventTarget = isPageScroller(scroller) ? ownerWindow(scroller) : scroller
  const hasScrollEnd = 'onscrollend' in target
  const quiet = new Timeout()
  const frame = new AnimationFrame()
  let isExpected = false

  const cancel = () => {
    quiet.clear()
    frame.cancel()
  }
  const settle = (event?: Event) => {
    cancel()
    isExpected = false
    onSettled(event)
  }
  // A frame later: after a long task the timer is due before the frame that starts the scroll.
  const wait = (timeout = SCROLL_SETTLED_TIMEOUT) => {
    cancel()
    quiet.start(timeout, () => frame.request(settle))
  }

  const stops = [
    watchScroll(scroller, () => {
      if (!hasScrollEnd) wait()
      else if (isExpected) wait(LOST_SCROLL_END_TIMEOUT)
    }),
    addEventListener(target, 'scrollend', settle),
  ]
  return {
    expect() {
      isExpected = true
      wait()
    },
    dispose() {
      cancel()
      for (const stop of stops) stop()
    },
  }
}
