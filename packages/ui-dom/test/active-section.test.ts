// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackActiveSection } from '../src/active-section'
import type { ActiveSectionTracker } from '../src/active-section'
import { createSections } from './section-layout'

const TOPS = { one: 0, two: 700, three: 1600, four: 2350 }
/** Past both checks of a scroll that did not come. */
const QUIET = 300

class Resizes {
  static callbacks = new Set<() => void>()
  static observed = new Set<Element>()
  constructor(private callback: () => void) {
    Resizes.callbacks.add(callback)
  }
  observe(element: Element) {
    Resizes.observed.add(element)
  }
  unobserve(element: Element) {
    Resizes.observed.delete(element)
  }
  disconnect() {
    Resizes.callbacks.delete(this.callback)
  }
}

describe('trackActiveSection', () => {
  let layout: ReturnType<typeof createSections>
  let tracker: ActiveSectionTracker | undefined
  let ids: string[]
  const changes: (string | null)[][] = []
  const settled = vi.fn()

  const track = (options?: Parameters<typeof createSections>[1]) => {
    layout = createSections(TOPS, options)
    ids = Object.keys(TOPS)
    tracker = trackActiveSection(document.body, {
      getTargets: () =>
        ids.flatMap((id) => {
          const element = document.getElementById(id)
          return element ? [{ id, element }] : []
        }),
      onChange: (id, { reason }) => changes.push([id, reason]),
      onPinSettled: settled,
    })
    tracker.refresh()
    return tracker
  }
  const press = (id: string) => tracker!.pin(id, { reason: 'link-press' }, true)
  const input = (type: string, target: EventTarget, init: object = {}) => {
    const event = new Event(type, { bubbles: true, cancelable: true })
    target.dispatchEvent(Object.assign(event, init))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('ResizeObserver', Resizes)
    document.defaultView!.ResizeObserver = Resizes as never
    changes.length = 0
    settled.mockClear()
  })
  afterEach(() => {
    tracker?.dispose()
    layout.remove()
    document.body.innerHTML = ''
    expect(Resizes.callbacks.size).toBe(0)
    Resizes.observed.clear()
    delete (document.defaultView as { ResizeObserver?: unknown }).ResizeObserver
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each([{ page: false }, { page: true }])('follows the scroll (page: $page)', ({ page }) => {
    track({ page })
    expect(changes).toEqual([['one', 'initial']])
    layout.scrollTo(100)
    layout.scrollTo(700)
    layout.scrollTo(2400)
    expect(changes.slice(1)).toEqual([
      ['two', 'scroll'],
      ['four', 'scroll'],
    ])
  })

  it('reads under the scroll padding and the scroll margin', () => {
    track()
    layout.scroller.style.setProperty('scroll-padding-top', '60px')
    const real = window.getComputedStyle.bind(window)
    const style = vi.spyOn(document.defaultView!, 'getComputedStyle')
    style.mockImplementation((element) => {
      const values = { scrollPaddingTop: '0px', scrollMarginTop: '0px' }
      if (element === layout.scroller) values.scrollPaddingTop = '60px'
      if (element.id === 'two') values.scrollMarginTop = '20px'
      return new Proxy(real(element), {
        get: (target, key) => {
          if (key in values) return values[key as keyof typeof values]
          const value = Reflect.get(target, key, target)
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
    })
    // The rule of the half scrollport is out of the way: the first section is near.
    layout.flow.two = 280
    layout.scrollTo(198)
    expect(changes).toHaveLength(1)
    layout.scrollTo(200)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
    style.mockRestore()
  })

  it('reads under the padding Sticky drops while focus is in a layer', () => {
    track()
    layout.flow.two = 280
    layout.scroller.style.setProperty('--sticky-scroll-padding-top', '60px')
    layout.scroller.style.setProperty('--sticky-focus-scroll-padding', '0px')
    layout.scrollTo(218)
    expect(changes).toHaveLength(1)
    layout.scrollTo(220)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('holds the target of a jump through its scroll, until the next one', () => {
    track()
    press('four')
    for (const top of [300, 900, 1800, 2350]) layout.scrollTo(top)
    expect(settled).not.toHaveBeenCalled()
    layout.scrollEnd()
    expect(settled).toHaveBeenCalledTimes(1)
    expect(changes.slice(1)).toEqual([['four', 'link-press']])
    layout.scrollTo(2000)
    expect(changes.at(-1)).toEqual(['three', 'scroll'])
  })

  it('holds a short last section that a jump cannot bring to the top', () => {
    track()
    layout.flow.four = 2900
    ids.splice(3, 0, 'last')
    layout.add('last', 2850)
    press('last')
    layout.scrollTo(2400)
    layout.scrollEnd()
    tracker!.refresh()
    expect(changes.at(-1)).toEqual(['last', 'link-press'])
    layout.scrollTo(2399)
    expect(changes.at(-1)).toEqual(['four', 'scroll'])
  })

  it('settles a jump that scrolls nothing', () => {
    track()
    press('one')
    vi.advanceTimersByTime(QUIET)
    expect(settled).toHaveBeenCalledTimes(1)
    layout.scrollTo(700)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('holds a jump whose scroll starts late', () => {
    track()
    press('three')
    vi.advanceTimersByTime(150)
    expect(settled).not.toHaveBeenCalled()
    layout.scrollTo(10)
    layout.scrollTo(1600)
    expect(changes.at(-1)).toEqual(['three', 'link-press'])
  })

  it('lets go of a pin that is not held where no jump to it ends', () => {
    track()
    tracker!.pin('three', { reason: 'hash-change' })
    layout.scrollTo(700)
    expect(changes.at(-1)).toEqual(['three', 'hash-change'])
    layout.scrollEnd()
    vi.advanceTimersByTime(QUIET)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('keeps a pin that is not held where a jump to it ends', () => {
    track()
    tracker!.pin('four', { reason: 'hash-change' })
    layout.scrollTo(2350)
    layout.scrollEnd()
    vi.advanceTimersByTime(QUIET)
    layout.flow.three = 2340
    layout.flow.four = 2390
    tracker!.refresh()
    expect(changes.at(-1)).toEqual(['four', 'hash-change'])
  })

  it.each([
    { name: 'the wheel', type: 'wheel', init: {} },
    { name: 'a touch', type: 'touchstart', init: {} },
    { name: 'a press on the scrollbar', type: 'pointerdown', init: {} },
    { name: 'a scrolling key', type: 'keydown', init: { key: 'PageDown' } },
    { name: 'Space', type: 'keydown', init: { key: ' ' } },
  ])('is released by $name during the scroll', ({ type, init }) => {
    track()
    press('four')
    layout.scrollTo(700)
    expect(changes.at(-1)).toEqual(['four', 'link-press'])
    input(type, layout.scroller, init)
    expect(settled).toHaveBeenCalledTimes(1)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('is not released by input that does not scroll the container', () => {
    track()
    const button = document.createElement('button')
    const field = document.createElement('input')
    const inner = document.createElement('div')
    inner.style.overflowY = 'auto'
    Object.defineProperties(inner, { scrollHeight: { value: 200 }, clientHeight: { value: 100 } })
    layout.scroller.append(button, field, inner)
    press('four')
    layout.scrollTo(700)
    input('wheel', inner)
    input('wheel', layout.scroller, { ctrlKey: true })
    input('pointerdown', layout.headings.two)
    input('keydown', layout.scroller, { key: 'Tab' })
    input('keydown', button, { key: ' ' })
    input('keydown', field, { key: 'ArrowDown' })
    expect(changes.at(-1)).toEqual(['four', 'link-press'])
    input('keydown', button, { key: 'ArrowDown' })
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('is released where a scroll it was not told of stops the jump', () => {
    track()
    const inner = document.createElement('div')
    inner.style.overflowY = 'auto'
    Object.defineProperties(inner, { scrollHeight: { value: 200 }, clientHeight: { value: 100 } })
    layout.scroller.append(inner)
    press('four')
    layout.scrollTo(700)
    input('wheel', inner)
    expect(changes.at(-1)).toEqual(['four', 'link-press'])
    layout.scrollEnd()
    vi.advanceTimersByTime(QUIET)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('lets go of a settled target that is no longer rendered', () => {
    track()
    press('four')
    layout.scrollTo(2350)
    layout.scrollEnd()
    tracker!.refresh()
    expect(changes.at(-1)).toEqual(['four', 'link-press'])
    layout.headings.four.checkVisibility = () => false
    tracker!.refresh()
    expect(changes.at(-1)).toEqual(['three', 'scroll'])
  })

  it('follows a scroller its targets are added to later, however deep', async () => {
    track()
    const pane = layout.scroller
    for (const heading of Object.values(layout.headings)) heading.remove()
    tracker!.refresh()
    expect(changes.at(-1)).toEqual([null, 'scroll'])
    const flow = document.createElement('div')
    flow.append(...Object.values(layout.headings))
    pane.append(flow)
    await vi.advanceTimersByTimeAsync(20)
    expect(changes.at(-1)).toEqual(['one', 'scroll'])
    layout.scrollTo(700)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
    layout.headings.two.id = 'other'
    await vi.advanceTimersByTimeAsync(20)
    expect(changes.at(-1)).toEqual(['one', 'scroll'])
  })

  it.each([
    { name: 'keeps the section its own mark pushes', pushed: 20, ends: 'two' },
    { name: 'leaves a section that content pushes too', pushed: 500, ends: 'one' },
  ])('$name', ({ pushed, ends }) => {
    let tall = 0
    Object.defineProperty(document.body, 'offsetHeight', {
      configurable: true,
      get: () => 80 + tall,
    })
    track()
    // Half a scrollport ahead of the second section is 400.
    layout.scrollTo(410)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
    tall = 20
    for (const id of Object.keys(TOPS)) layout.flow[id] += pushed
    layout.size.content += pushed
    tracker!.refresh()
    layout.scrollTo(412)
    expect(changes.at(-1)![0]).toBe(ends)
    layout.scrollTo(405)
    expect(changes.at(-1)![0]).toBe('one')
    delete (document.body as { offsetHeight?: unknown }).offsetHeight
  })

  it('stays on a settled target when content above it grows', () => {
    track()
    press('four')
    layout.scrollTo(2350)
    layout.scrollEnd()
    layout.size.content += 500
    layout.flow.four += 500
    layout.scrollTo(2850)
    layout.flow.three = 2840
    layout.flow.four = 2890
    tracker!.refresh()
    expect(changes.at(-1)).toEqual(['four', 'link-press'])
    layout.scrollTo(2845)
    expect(changes.at(-1)).toEqual(['three', 'scroll'])
  })

  it('reads again when the content resizes, in a frame', () => {
    track()
    layout.scrollTo(700)
    layout.flow.three = 701
    for (const callback of Resizes.callbacks) callback()
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
    vi.advanceTimersByTime(20)
    expect(changes.at(-1)).toEqual(['three', 'scroll'])
    expect(Resizes.observed.has(layout.headings.one)).toBe(true)
  })

  it('finds a section that mounts late, and leaves out one that is gone', () => {
    track()
    ids.push('late')
    layout.scrollTo(2000)
    expect(changes.at(-1)).toEqual(['three', 'scroll'])
    const late = layout.add('late', 1990)
    layout.scrollTo(2001)
    expect(changes.at(-1)).toEqual(['late', 'scroll'])
    late.remove()
    tracker!.refresh()
    expect(changes.at(-1)).toEqual(['three', 'scroll'])
  })

  it('leaves out a section that is not rendered', () => {
    track()
    layout.headings.two.checkVisibility = () => false
    layout.scrollTo(720)
    expect(changes).toEqual([['one', 'initial']])
    layout.headings.two.checkVisibility = () => true
    layout.scrollTo(721)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('reports none once every section is gone, and nothing before the first', () => {
    track()
    ids = []
    tracker!.refresh()
    expect(changes.at(-1)).toEqual([null, 'scroll'])
    tracker!.dispose()
    changes.length = 0
    tracker = trackActiveSection(document.body, {
      getTargets: () => [],
      onChange: (id, { reason }) => changes.push([id, reason]),
    })
    tracker.refresh()
    expect(changes).toEqual([])
  })

  it('asks once for a section, and again when it is pressed', () => {
    track()
    layout.scrollTo(700)
    layout.scrollTo(710)
    expect(changes).toHaveLength(2)
    press('two')
    expect(changes.at(-1)).toEqual(['two', 'link-press'])
  })

  it('listens to nothing once it is disposed', () => {
    track()
    press('four')
    tracker!.dispose()
    changes.length = 0
    layout.scrollTo(700)
    input('wheel', layout.scroller)
    vi.advanceTimersByTime(QUIET)
    expect(changes).toEqual([])
  })
})
