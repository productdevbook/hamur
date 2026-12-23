// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackActiveSection } from '../src/active-section'
import type { ActiveSectionTarget, ActiveSectionTracker } from '../src/active-section'
import { createSections } from './section-layout'

const TOPS = { one: 0, two: 700, three: 1600, four: 2350 }
/** Past both checks of a scroll that did not come. */
const QUIET = 300

describe('trackActiveSection', () => {
  let layout: ReturnType<typeof createSections>
  let tracker: ActiveSectionTracker<'press' | 'back'>
  let targets: ActiveSectionTarget[]
  const changes: [string | null, string][] = []

  const track = (options?: Parameters<typeof createSections>[1]) => {
    layout = createSections(TOPS, options)
    targets = Object.entries(layout.headings).map(([id, element]) => ({ id, element }))
    tracker = trackActiveSection<'press' | 'back'>(document.body, {
      getTargets: () => targets,
      onChange: (id, { reason }) => changes.push([id, reason]),
    })
    tracker.refresh()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    changes.length = 0
  })
  afterEach(() => {
    tracker.dispose()
    layout.remove()
    vi.useRealTimers()
  })

  describe('jump', () => {
    it.each([{ page: false }, { page: true }])(
      'scrolls to the target at once and holds it (page: $page)',
      ({ page }) => {
        track({ page })
        expect(tracker.jump('three', { reason: 'press' })).toBe(true)
        expect(layout.size.top).toBe(1600)
        expect(changes.at(-1)).toEqual(['three', 'press'])
        layout.size.content = 2000
        layout.scrollTo(1400)
        layout.scrollEnd()
        vi.advanceTimersByTime(QUIET)
        expect(changes.at(-1)).toEqual(['three', 'press'])
        layout.scrollTo(0)
        expect(changes.at(-1)).toEqual(['one', 'scroll'])
      },
    )

    it('takes a target after another at once', () => {
      track()
      tracker.jump('three', { reason: 'press' })
      tracker.jump('two', { reason: 'press' })
      layout.scrollTo(layout.size.top)
      vi.advanceTimersByTime(QUIET)
      expect(layout.size.top).toBe(700)
      expect(changes.slice(1)).toEqual([
        ['three', 'press'],
        ['two', 'press'],
      ])
    })

    it('refuses a target that is not in the page, and leaves the scroll alone', () => {
      track()
      expect(tracker.jump('five', { reason: 'press' })).toBe(false)
      expect(layout.size.top).toBe(0)
      expect(changes).toHaveLength(1)
    })
  })

  it('reads and scrolls to targets known by their offset alone', () => {
    track()
    layout.scroller.style.setProperty('--sticky-scroll-padding-top', '60px')
    layout.scroller.style.setProperty('--sticky-focus-scroll-padding', '0px')
    const scrollTo = vi.fn()
    targets = [0, 280, 2000].map((offset) => ({
      id: String(offset),
      element: layout.scroller,
      offset,
      scrollTo,
    }))
    layout.scrollTo(218)
    expect(changes.at(-1)).toEqual(['0', 'scroll'])
    layout.scrollTo(220)
    expect(changes.at(-1)).toEqual(['280', 'scroll'])
    tracker.jump('2000', { reason: 'press' })
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(60)
    expect(layout.size.top).toBe(220)
    expect(changes.at(-1)).toEqual(['2000', 'press'])
  })

  describe('save', () => {
    it('puts the position back and reads there', () => {
      track()
      layout.scrollTo(720)
      const restore = tracker.save()
      tracker.jump('four', { reason: 'press' })
      expect(layout.size.top).toBe(2350)
      restore({ reason: 'back' })
      expect(layout.size.top).toBe(720)
      expect(changes.at(-1)).toEqual(['two', 'back'])
    })

    it('puts the target of an earlier jump back too', () => {
      track()
      layout.flow.four = 2390
      tracker.jump('three', { reason: 'press' })
      layout.scrollTo(2400)
      layout.scrollEnd()
      vi.advanceTimersByTime(QUIET)
      expect(changes.at(-1)).toEqual(['three', 'press'])
      const restore = tracker.save()
      tracker.jump('one', { reason: 'press' })
      restore({ reason: 'back' })
      expect(layout.size.top).toBe(2400)
      expect(changes.at(-1)).toEqual(['three', 'back'])
    })

    it('reads in place of the target of an earlier jump that left the page', () => {
      track()
      tracker.jump('three', { reason: 'press' })
      const restore = tracker.save()
      tracker.jump('one', { reason: 'press' })
      const all = targets
      targets = all.filter(({ id }) => id !== 'three')
      restore({ reason: 'back' })
      expect(changes.at(-1)).toEqual(['two', 'back'])
      layout.scrollTo(0)
      targets = all
      tracker.refresh()
      expect(changes.at(-1)).toEqual(['one', 'scroll'])
    })

    it('lets the caller write the position', () => {
      track()
      const write = vi.fn(() => {
        layout.size.top = 1600
      })
      tracker.save(write)({ reason: 'back' })
      expect(write).toHaveBeenCalledTimes(1)
      expect(changes.at(-1)).toEqual(['three', 'back'])
    })
  })
})
