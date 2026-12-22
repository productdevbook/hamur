// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isPageScroller, readScroll, watchScroll } from '../src/scroll-direction'

const scrollable = (scrollTop: number, flexDirection = '') => {
  const element = document.createElement('div')
  element.style.flexDirection = flexDirection
  document.body.append(element)
  Object.defineProperties(element, {
    scrollHeight: { value: 1000 },
    clientHeight: { value: 400 },
    scrollTop: { value: scrollTop },
  })
  return element
}

describe('scroll-direction', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('reads the px from the top, in a reversed column too', () => {
    expect(readScroll(scrollable(150))).toEqual({ scrollTop: 150, maxScroll: 600 })
    expect(readScroll(scrollable(-150, 'column-reverse'))).toEqual({
      scrollTop: 450,
      maxScroll: 600,
    })
  })

  it('shares one passive listener per scroller and removes it with the last watcher', () => {
    const scroller = scrollable(0)
    const add = vi.spyOn(scroller, 'addEventListener')
    const first = vi.fn()
    const second = vi.fn()
    const stopFirst = watchScroll(scroller, first)
    const stopSecond = watchScroll(scroller, second)
    expect(add).toHaveBeenCalledTimes(1)
    expect(add.mock.calls[0][2]).toEqual({ passive: true })
    scroller.dispatchEvent(new Event('scroll'))
    stopFirst()
    scroller.dispatchEvent(new Event('scroll'))
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(2)
    stopSecond()
    scroller.dispatchEvent(new Event('scroll'))
    expect(second).toHaveBeenCalledTimes(2)
    watchScroll(scroller, first)()
    expect(add).toHaveBeenCalledTimes(2)
  })

  it('hears the page’s scroll on the window', () => {
    expect(isPageScroller(document.documentElement)).toBe(true)
    const fn = vi.fn()
    const stop = watchScroll(document.documentElement, fn)
    document.defaultView!.dispatchEvent(new Event('scroll'))
    expect(fn).toHaveBeenCalledTimes(1)
    stop()
  })
})
