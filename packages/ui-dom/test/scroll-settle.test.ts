// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCROLL_SETTLE_TIMEOUT, ScrollSettleDetector } from '../src/scroll-settle'
import type { ScrollSettleParams } from '../src/scroll-settle'

const isJSDOM = /jsdom/.test(navigator.userAgent)

describe.skipIf(!isJSDOM)('ScrollSettleDetector', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const create = (scrollend: boolean, given: Partial<ScrollSettleParams> = {}) => {
    // A bare target has no `onscrollend`, as a browser without the event.
    const target = new EventTarget() as Element
    if (scrollend) Object.assign(target, { onscrollend: null })
    const onSettle = vi.fn()
    const detector = new ScrollSettleDetector({
      onScroll: () => true,
      isScrolling: () => true,
      onSettle,
      ...given,
    })
    detector.observe(target)
    return {
      target,
      detector,
      onSettle,
      fire: (type: string) => target.dispatchEvent(new Event(type)),
    }
  }
  const touch = (target: EventTarget, type: string, identifier: number) =>
    target.dispatchEvent(Object.assign(new Event(type), { changedTouches: [{ identifier }] }))

  it('settles at scrollend and not on the timer where the event exists', () => {
    const { fire, onSettle } = create(true)
    fire('scroll')
    vi.advanceTimersByTime(SCROLL_SETTLE_TIMEOUT * 5)
    expect(onSettle).not.toHaveBeenCalled()
    fire('scrollend')
    expect(onSettle).toHaveBeenCalledTimes(1)
    expect(onSettle.mock.calls[0][0]).toBeInstanceOf(Event)
  })

  it('settles once, after the last scroll event, where the event is missing', () => {
    const { fire, onSettle } = create(false)
    fire('scroll')
    vi.advanceTimersByTime(SCROLL_SETTLE_TIMEOUT - 1)
    fire('scroll')
    vi.advanceTimersByTime(SCROLL_SETTLE_TIMEOUT - 1)
    expect(onSettle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onSettle).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(onSettle).toHaveBeenCalledTimes(1)
  })

  it('runs the timer beside scrollend when forced, and settles once', () => {
    const { fire, onSettle } = create(true, { isForced: () => true })
    fire('scroll')
    fire('scrollend')
    vi.advanceTimersByTime(1000)
    expect(onSettle).toHaveBeenCalledTimes(1)
    fire('scroll')
    vi.advanceTimersByTime(SCROLL_SETTLE_TIMEOUT)
    expect(onSettle).toHaveBeenCalledTimes(2)
  })

  it('ignores a scroll its owner refuses and a scrollend of none', () => {
    const { fire, onSettle } = create(false, { onScroll: () => false, isScrolling: () => false })
    fire('scroll')
    fire('scrollend')
    vi.advanceTimersByTime(1000)
    expect(onSettle).not.toHaveBeenCalled()
  })

  it.each([
    { waitsForTouch: true, held: 0 },
    { waitsForTouch: false, held: 1 },
  ])(
    'with waitsForTouch $waitsForTouch settles $held times under a finger',
    ({ waitsForTouch, held }) => {
      const { target, fire, onSettle } = create(false, { waitsForTouch })
      touch(target, 'touchstart', 1)
      touch(target, 'touchstart', 2)
      fire('scroll')
      vi.advanceTimersByTime(1000)
      expect(onSettle).toHaveBeenCalledTimes(held)
      touch(target, 'touchend', 1)
      vi.advanceTimersByTime(1000)
      expect(onSettle).toHaveBeenCalledTimes(held)
      touch(target, 'touchcancel', 2)
      vi.advanceTimersByTime(SCROLL_SETTLE_TIMEOUT)
      expect(onSettle).toHaveBeenCalledTimes(1)
    },
  )

  it('lets go of its target and its timer', () => {
    const { detector, fire, onSettle } = create(false)
    fire('scroll')
    detector.observe(null)
    fire('scroll')
    fire('scrollend')
    vi.advanceTimersByTime(1000)
    expect(onSettle).not.toHaveBeenCalled()
  })
})
