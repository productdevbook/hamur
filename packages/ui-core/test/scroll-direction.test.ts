import { describe, expect, it } from 'vitest'
import {
  createScrollDirectionState,
  reduceScrollDirection,
  showScrollDirection,
} from '../src/scroll-direction'
import type { ScrollDirectionInput, ScrollDirectionState } from '../src/scroll-direction'

const SIZE = 50
const MAX = 1000

const input = (distance: number, given: Partial<ScrollDirectionInput> = {}) => ({
  distance,
  max: MAX,
  size: SIZE,
  ...given,
})

/** The state after each of `distances`, from a shown bar at the first. */
function scroll(distances: number[], given: Partial<ScrollDirectionInput> = {}) {
  let state: ScrollDirectionState = createScrollDirectionState(input(distances[0], given))
  return distances.slice(1).map((at) => (state = reduceScrollDirection(state, input(at, given))))
}
const hidden = (distances: number[], given?: Partial<ScrollDirectionInput>) =>
  scroll(distances, given).map((state) => state.hidden)

describe('reduceScrollDirection', () => {
  it('hides after more than the size of travel, past the size', () => {
    expect(hidden([0, SIZE, SIZE + 1])).toEqual([false, true])
    expect(hidden([400, 380, 420, 430, 431])).toEqual([false, false, false, true])
  })

  it('shows after the threshold back, 10px or the given one', () => {
    expect(hidden([0, 300, 290, 289])).toEqual([true, true, false])
    expect(hidden([0, 300, 271, 269], { showThreshold: 30 })).toEqual([true, true, false])
  })

  it('shows at the start, and reads an overscroll as the edge', () => {
    expect(hidden([0, 300, 0], { showThreshold: MAX })).toEqual([true, false])
    expect(hidden([0, 300, -30], { showThreshold: MAX })).toEqual([true, false])
  })

  it('shows at the end unless `showAtEnd` is false', () => {
    expect(hidden([0, 300, MAX])).toEqual([true, false])
    expect(hidden([0, 300, MAX + 30])).toEqual([true, false])
    expect(hidden([0, 300, MAX], { showAtEnd: false })).toEqual([true, true])
    expect(hidden([0, 300, MAX, MAX - 11], { showAtEnd: false })).toEqual([true, true, false])
  })

  it('adds up the travel while the range changes on every reading', () => {
    let state = createScrollDirectionState(input(0))
    const read = (distance: number, max: number) =>
      (state = reduceScrollDirection(state, input(distance, { max }))).hidden
    expect([20, 40, 60, 80].map((at) => read(at, MAX + at * 5))).toEqual([false, false, true, true])
    expect([76, 72, 68].map((at) => read(at, MAX + 900 - at * 5))).toEqual([true, true, false])
  })

  it('keeps the bar as it is when only the range changes', () => {
    const [shown] = scroll([0, 40])
    expect(reduceScrollDirection(shown, input(40, { max: 2000 }))).toBe(shown)
    const [away] = scroll([0, 300])
    expect(reduceScrollDirection(away, input(300, { max: 2000 }))).toBe(away)
  })

  it('reads a range that shrank under the reader as no scroll back', () => {
    const given = { max: 200, showAtEnd: false }
    const [away] = scroll([0, 300])
    const cut = reduceScrollDirection(away, input(300, given))
    expect(cut).toMatchObject({ hidden: true, last: 200 })
    expect(reduceScrollDirection(cut, input(190, given)).hidden).toBe(true)
    expect(reduceScrollDirection(cut, input(189, given)).hidden).toBe(false)
  })

  it('shows when a changed range leaves the content at an edge', () => {
    const [away] = scroll([0, 300])
    expect(reduceScrollDirection(away, input(200, { max: 200 })).hidden).toBe(false)
    expect(reduceScrollDirection(away, input(200, { max: 200, showAtEnd: false })).hidden).toBe(
      true,
    )
    expect(reduceScrollDirection(away, input(0, { max: 0, showAtEnd: false })).hidden).toBe(false)
  })

  it('never hides on a page with no room to scroll', () => {
    expect(hidden([0, 80, 120], { max: 0 })).toEqual([false, false])
  })

  it('returns the same state for the same reading', () => {
    const [first, second] = scroll([0, 300, 300])
    expect(second).toBe(first)
  })
})

describe('showScrollDirection', () => {
  it('shows the bar until the size is travelled again', () => {
    const [away] = scroll([0, 300])
    const shown = showScrollDirection(away)
    expect(shown.hidden).toBe(false)
    const near = reduceScrollDirection(shown, input(350))
    expect(near.hidden).toBe(false)
    expect(reduceScrollDirection(near, input(351)).hidden).toBe(true)
  })
})
