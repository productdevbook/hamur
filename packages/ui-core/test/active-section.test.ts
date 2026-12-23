import { describe, expect, it } from 'vitest'
import {
  createActiveSectionPin,
  getActiveSection,
  getActiveSectionPosition,
  isActiveSectionPushed,
  isActiveSectionReached,
  resolveScrollInset,
  scrollActiveSectionPin,
  settleActiveSectionPin,
} from '../src/active-section'

const PORT = 600

/** The sections that are current at each scroll position, for sections of `heights` in order. */
function currentAt(heights: number[], tops: number[], port = PORT) {
  const positions = heights.map((_, index) =>
    heights.slice(0, index).reduce((sum, each) => sum + each, 0),
  )
  const scrollHeight = heights.reduce((sum, each) => sum + each, 0)
  return tops.map((scrollTop) =>
    getActiveSection(positions, { scrollTop, clientHeight: port, scrollHeight }),
  )
}

describe('getActiveSection', () => {
  it('is the last section at or before the scroll position', () => {
    const heights = [250, 250, 250, 3000]
    expect(currentAt(heights, [0, 248, 250, 498, 500])).toEqual([0, 0, 1, 1, 2])
  })

  it('takes the next section once the one before is over half a scrollport behind', () => {
    // The second starts at 1000: within half a scrollport ahead from 700 on.
    expect(currentAt([1000, 3000], [299, 700, 701, 999])).toEqual([0, 0, 1, 1])
  })

  it('keeps a section shorter than half a scrollport until the next is reached', () => {
    expect(currentAt([1000, 200, 3000], [1000, 1150, 1198, 1199])).toEqual([1, 1, 1, 2])
  })

  it('is the first before any section, and none without sections', () => {
    const scroll = { scrollTop: 0, clientHeight: PORT, scrollHeight: 5000 }
    expect(getActiveSection([900, 1500], scroll)).toBe(0)
    expect(getActiveSection([], scroll)).toBe(-1)
  })

  it('makes a last section current that is too short to reach the top', () => {
    // The scroll range ends at 1100, the last section starts at 1400.
    expect(currentAt([1000, 400, 300], [1000, 1098, 1100])).toEqual([1, 1, 2])
  })

  it('makes each of three short sections at the end current in turn', () => {
    const heights = [2000, 100, 100, 100]
    const tops = Array.from({ length: 1701 }, (_, index) => index)
    const seen = Array.from(new Set(currentAt(heights, tops)))
    expect(seen).toEqual([0, 1, 2, 3])
    expect(currentAt(heights, [1700])).toEqual([3])
  })

  it('makes each of the sections crowded at the start current in turn', () => {
    const positions = [-40, 10, 60, 2000]
    const at = (scrollTop: number) =>
      getActiveSection(positions, { scrollTop, clientHeight: PORT, scrollHeight: 5000 })
    expect([0, 31, 33, 66].map(at)).toEqual([0, 0, 1, 2])
  })

  it('takes the sections as they are without a scroll range', () => {
    const scroll = { scrollTop: 0, clientHeight: PORT, scrollHeight: 400 }
    expect(getActiveSection([0, 100, 200], scroll)).toBe(0)
  })

  it('reads a position short of a section by a rounded pixel as the section', () => {
    const at = (scrollTop: number) =>
      getActiveSection([0, 200.6], { scrollTop, clientHeight: PORT, scrollHeight: 5000 })
    expect(at(200)).toBe(1)
    expect(at(199)).toBe(0)
  })

  it('takes the first of the sections at one position, in any order', () => {
    const scroll = { scrollTop: 900, clientHeight: PORT, scrollHeight: 5000 }
    expect(getActiveSection([2000, 800, 800, 0], scroll)).toBe(1)
  })
})

describe('getActiveSectionPosition', () => {
  it('is where a jump puts the target under the scroll padding and its own margin', () => {
    const input = { top: 300, scrollTop: 1000, scrollPadding: 60, scrollMargin: 8 }
    expect(getActiveSectionPosition(input)).toBe(1232)
  })
})

describe('isActiveSectionPushed', () => {
  // The second section started at 700 when it was taken early, at 410.
  const at = (second: number, growth: number, scrollTop = 410) =>
    isActiveSectionPushed([0, second, 3000], 1, second - 700, growth, {
      scrollTop,
      clientHeight: PORT,
      scrollHeight: 5000,
    })

  it('is one the list moved by no more than it changed itself', () => {
    expect(at(720, 20)).toBe(true)
    expect(at(712, 20)).toBe(true)
    expect(at(1200, 20)).toBe(false)
    expect(at(700, 20)).toBe(false)
    expect(at(720, 0)).toBe(false)
  })

  it('is no longer one where it would not be reached without the change either', () => {
    expect(at(720, 20, 390)).toBe(false)
  })
})

describe('isActiveSectionReached', () => {
  const at = (position: number, scrollTop: number) =>
    isActiveSectionReached(position, { scrollTop, clientHeight: PORT, scrollHeight: 2600 })

  it('is where the jump ends, the edges of the range included', () => {
    expect(at(1000, 1001)).toBe(true)
    expect(at(1000, 1010)).toBe(false)
    expect(at(2500, 2000)).toBe(true)
    expect(at(-60, 0)).toBe(true)
  })
})

describe('the pin of a jump', () => {
  const scroll = (scrollTop: number, scrollHeight = 2600) => ({
    scrollTop,
    clientHeight: PORT,
    scrollHeight,
  })
  const settled = (top: number) =>
    settleActiveSectionPin(createActiveSectionPin('a', true, scroll(0)), top, scroll(top))!

  it('holds through the scroll of the jump, and settles at its target', () => {
    const pin = createActiveSectionPin('a', true, scroll(0))
    expect(scrollActiveSectionPin(pin, scroll(400))).toBe(pin)
    expect(settleActiveSectionPin(pin, 1000, scroll(1000))).toMatchObject({
      id: 'a',
      settled: true,
    })
  })

  it('is released by the first scroll after it settled, and not by one that moves nothing', () => {
    const pin = settled(1000)
    expect(scrollActiveSectionPin(pin, scroll(1000.4))).toBe(pin)
    expect(scrollActiveSectionPin(pin, scroll(1001))).toBe(null)
  })

  it('stays when the content above it grew', () => {
    const pin = scrollActiveSectionPin(settled(1000), scroll(1300, 2900))
    expect(pin).toMatchObject({ id: 'a', settled: true, scrollTop: 1300 })
    expect(scrollActiveSectionPin(pin!, scroll(1310, 2900))).toBe(null)
  })

  it('waits for a scroll that starts late or pauses', () => {
    const first = settleActiveSectionPin(
      createActiveSectionPin('a', true, scroll(0)),
      1000,
      scroll(0),
    )!
    expect(first.settled).toBe(false)
    const paused = settleActiveSectionPin(first, 1000, scroll(300))!
    expect(paused.settled).toBe(false)
    expect(settleActiveSectionPin(paused, 1000, scroll(300))!.settled).toBe(true)
  })

  it('is released short of its target unless it is held', () => {
    const pin = createActiveSectionPin('a', false, scroll(300))
    const checked = settleActiveSectionPin(pin, 1000, scroll(300))!
    expect(checked.settled).toBe(false)
    expect(settleActiveSectionPin(checked, 1000, scroll(300))).toBe(null)
    expect(settleActiveSectionPin(pin, 1000, scroll(1000))!.settled).toBe(true)
  })
})

describe('resolveScrollInset', () => {
  it.each([
    { value: '60px', px: 60 },
    { value: '10%', px: 50 },
    { value: 'auto', px: 0 },
    { value: '', px: 0 },
    { value: '-8px', px: -8 },
    { value: 'calc(10% + 20px)', px: 70 },
    { value: 'calc(10% - 20px)', px: 30 },
    { value: 'max(5%, 60px)', px: 60 },
    { value: 'max(20%, 60px)', px: 100 },
  ])('gives $px px for "$value" of 500', ({ value, px }) => {
    expect(resolveScrollInset(value, 500)).toBe(px)
  })
})
