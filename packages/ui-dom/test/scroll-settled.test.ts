// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { watchScrollSettled } from '../src/scroll-settled'
import type { ScrollSettledWatch } from '../src/scroll-settled'

const FRAME = 20

describe('watchScrollSettled', () => {
  let scroller: HTMLElement
  let watch: ScrollSettledWatch
  const onSettled = vi.fn()
  const fire = (type: string) => scroller.dispatchEvent(new Event(type))
  const start = (hasScrollEnd: boolean) => {
    // jsdom has the handler attribute.
    const names = new Proxy(scroller, {
      has: (target, key) => (key === 'onscrollend' ? hasScrollEnd : Reflect.has(target, key)),
      get: (target, key) => {
        const value = Reflect.get(target, key, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    watch = watchScrollSettled(names, onSettled)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    onSettled.mockClear()
    scroller = document.createElement('div')
    document.body.append(scroller)
  })
  afterEach(() => {
    watch.dispose()
    scroller.remove()
    vi.useRealTimers()
  })

  it('settles at the `scrollend`, however long the scroll pauses', () => {
    start(true)
    fire('scroll')
    vi.advanceTimersByTime(5000)
    expect(onSettled).not.toHaveBeenCalled()
    fire('scrollend')
    expect(onSettled).toHaveBeenCalledTimes(1)
    expect(onSettled.mock.calls[0][0]).toMatchObject({ type: 'scrollend' })
  })

  it('settles 100ms after the last `scroll` where there is no `scrollend`', () => {
    start(false)
    fire('scroll')
    vi.advanceTimersByTime(90)
    fire('scroll')
    vi.advanceTimersByTime(90)
    expect(onSettled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(10 + FRAME)
    expect(onSettled).toHaveBeenCalledTimes(1)
  })

  it.each([{ hasScrollEnd: true }, { hasScrollEnd: false }])(
    'settles an expected scroll that never comes (scrollend: $hasScrollEnd)',
    ({ hasScrollEnd }) => {
      start(hasScrollEnd)
      vi.advanceTimersByTime(1000)
      expect(onSettled).not.toHaveBeenCalled()
      watch.expect()
      vi.advanceTimersByTime(90)
      expect(onSettled).not.toHaveBeenCalled()
      vi.advanceTimersByTime(10 + FRAME)
      expect(onSettled).toHaveBeenCalledTimes(1)
    },
  )

  it('waits for the `scrollend` of an expected scroll once it moves, and not forever', () => {
    start(true)
    watch.expect()
    fire('scroll')
    vi.advanceTimersByTime(900)
    expect(onSettled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100 + FRAME)
    expect(onSettled).toHaveBeenCalledTimes(1)
  })

  it('tells nothing after it is disposed', () => {
    start(false)
    fire('scroll')
    watch.dispose()
    fire('scrollend')
    vi.advanceTimersByTime(1000)
    expect(onSettled).not.toHaveBeenCalled()
  })

  it('hears the scroll of the page on the document', () => {
    start(true)
    const page = watchScrollSettled(document.documentElement, onSettled)
    document.dispatchEvent(new Event('scrollend', { bubbles: true }))
    page.dispose()
    expect(onSettled).toHaveBeenCalledTimes(1)
  })
})
