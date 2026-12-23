import { describe, expect, it } from 'vitest'
import {
  STORIES_ROTATION,
  getStoriesDuration,
  getStoriesIndex,
  getStoriesItemName,
  getStoriesKeyDirection,
  getStoriesLabels,
  getStoriesMediaDuration,
  getStoriesProgress,
  getStoriesStatus,
  getStoriesStep,
} from '../src/stories'

describe('getStoriesIndex', () => {
  it.each([
    { value: 1, count: 3, index: 1 },
    { value: 9, count: 3, index: 2 },
    { value: -1, count: 3, index: 0 },
    { value: 1.7, count: 3, index: 1 },
    { value: Number.NaN, count: 3, index: 0 },
    { value: 2, count: 0, index: 0 },
    { value: 2, count: Number.NaN, index: 0 },
  ])('$value of $count is $index', ({ value, count, index }) => {
    expect(getStoriesIndex(value, count)).toBe(index)
  })
})

describe('getStoriesStep', () => {
  it.each([
    { direction: 'next', index: 0, count: 3, step: { type: 'go', value: 1 } },
    { direction: 'next', index: 2, count: 3, step: { type: 'complete' } },
    { direction: 'previous', index: 2, count: 3, step: { type: 'go', value: 1 } },
    { direction: 'previous', index: 0, count: 3, step: { type: 'restart' } },
    { direction: 'next', index: 0, count: 0, step: { type: 'none' } },
  ] as const)('$direction from $index of $count: $step.type', (row) => {
    expect(getStoriesStep(row.direction, row.index, row.count)).toEqual(row.step)
  })
})

describe('getStoriesKeyDirection', () => {
  it.each([
    { key: 'ArrowRight', rtl: false, direction: 'next' },
    { key: 'ArrowLeft', rtl: false, direction: 'previous' },
    { key: 'ArrowRight', rtl: true, direction: 'previous' },
    { key: 'ArrowLeft', rtl: true, direction: 'next' },
    { key: 'ArrowDown', rtl: false, direction: null },
    { key: ' ', rtl: false, direction: null },
  ])('$key with rtl $rtl is $direction', ({ key, rtl, direction }) => {
    expect(getStoriesKeyDirection(key, rtl)).toBe(direction)
  })
})

describe('durations', () => {
  it.each([
    { item: 2000, root: 4000, duration: 2000 },
    { item: undefined, root: 4000, duration: 4000 },
    { item: 0, root: 4000, duration: 4000 },
    { item: Infinity, root: Number.NaN, duration: 5000 },
  ])('an item of $item in a Root of $root lasts $duration', ({ item, root, duration }) => {
    expect(getStoriesDuration(item, root)).toBe(duration)
  })

  it('cuts the media, never stretches it', () => {
    expect(getStoriesMediaDuration(8000, undefined)).toBe(8000)
    expect(getStoriesMediaDuration(8000, 3000)).toBe(3000)
    expect(getStoriesMediaDuration(8000, 9000)).toBe(8000)
  })

  it('gives the progress from 0 to 1', () => {
    expect(getStoriesProgress(1000, 3000)).toBe(0.3333)
    expect(getStoriesProgress(4000, 3000)).toBe(1)
    expect(getStoriesProgress(-1, 3000)).toBe(0)
    expect(getStoriesProgress(0, 0)).toBe(0)
    expect(getStoriesProgress(1, Number.NaN)).toBe(0)
  })
})

describe('getStoriesStatus', () => {
  const status = (holds: Partial<typeof STORIES_ROTATION>, playing = true, ended = false) =>
    getStoriesStatus({ ...STORIES_ROTATION, ...holds }, playing, ended)

  it('runs while playing with no hold', () => {
    expect(status({})).toEqual({ active: true, running: true, paused: false, ariaLive: 'off' })
  })

  it.each([
    { hold: 'pressed', ariaLive: 'off' },
    { hold: 'hidden', ariaLive: 'off' },
    { hold: 'offscreen', ariaLive: 'off' },
    { hold: 'focusWithin', ariaLive: 'polite' },
  ])('is paused, not active and $ariaLive with $hold', ({ hold, ariaLive }) => {
    expect(status({ [hold]: true })).toEqual({
      active: false,
      running: false,
      paused: true,
      ariaLive,
    })
  })

  it('stays active while loading, so the media is asked to play', () => {
    expect(status({ loading: true })).toEqual({
      active: true,
      running: false,
      paused: true,
      ariaLive: 'off',
    })
  })

  it.each([
    { name: 'stopped', playing: false, ended: false },
    { name: 'over', playing: true, ended: true },
  ])('is not paused, and announces, while $name', ({ playing, ended }) => {
    expect(status({ pressed: true }, playing, ended)).toEqual({
      active: false,
      running: false,
      paused: false,
      ariaLive: 'polite',
    })
  })
})

describe('labels', () => {
  it('names an item by its number from 1', () => {
    expect(getStoriesItemName(undefined, 1, 5)).toBe('Story 2 of 5')
    expect(getStoriesItemName({ item: '{index}/{count}' }, 0, 2)).toBe('1/2')
  })

  it('keeps the default for a missing one and takes an empty one', () => {
    const labels = getStoriesLabels({ play: undefined, next: '' })
    expect(labels.play).toBe('Play')
    expect(labels.next).toBe('')
  })
})
