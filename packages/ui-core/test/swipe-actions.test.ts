import { describe, expect, it } from 'vitest'
import {
  SWIPE_ACTIONS_FULL_SWIPE_WARNING,
  SWIPE_ACTIONS_NAME_WARNING,
  getSwipeActionsDrag,
  getSwipeActionsRelease,
  getSwipeActionsRest,
  getSwipeActionsSign,
  getSwipeActionsWarnings,
  isSwipeActionsEdgeTouch,
} from '../src/swipe-actions'
import type { SwipeActionsDragInput } from '../src/swipe-actions'

const input = (given: Partial<SwipeActionsDragInput>): SwipeActionsDragInput => ({
  openSide: null,
  delta: 0,
  sizes: { start: 80, end: 160 },
  width: 400,
  fullSwipe: { start: false, end: false },
  fullSwipeThreshold: 0.6,
  rtl: false,
  ...given,
})

const END_FULL = { fullSwipe: { start: false, end: true } }

const release = (given: Partial<SwipeActionsDragInput> & { velocity?: number }) =>
  getSwipeActionsRelease({ velocity: 0, ...input(given), ...given })

describe('the sides', () => {
  it.each([
    { side: 'start', rtl: false, sign: 1 },
    { side: 'end', rtl: false, sign: -1 },
    { side: 'start', rtl: true, sign: -1 },
    { side: 'end', rtl: true, sign: 1 },
  ] as const)('shows $side by moving toward $sign (rtl $rtl)', ({ side, rtl, sign }) => {
    expect(getSwipeActionsSign(side, rtl)).toBe(sign)
    const size = side === 'start' ? 80 : 160
    expect(getSwipeActionsRest(side, input({ rtl }))).toEqual({
      offset: sign * size,
      side,
      size,
      progress: 1,
    })
  })

  it('rests at 0 while closed, and for a side without Actions', () => {
    expect(getSwipeActionsRest(null, input({})).offset).toBe(0)
    expect(getSwipeActionsRest('start', input({ sizes: { start: 0, end: 160 } })).offset).toBe(0)
  })
})

describe('getSwipeActionsDrag', () => {
  it('follows the pointer up to the width of the side', () => {
    expect(getSwipeActionsDrag(input({ delta: -80 }))).toMatchObject({
      offset: -80,
      side: 'end',
      size: 160,
      progress: 0.5,
    })
    expect(getSwipeActionsDrag(input({ delta: 40 }))).toMatchObject({ offset: 40, side: 'start' })
    expect(getSwipeActionsDrag(input({ delta: 40, rtl: true }))).toMatchObject({
      offset: 40,
      side: 'end',
    })
  })

  it('resists past the width, and toward a side without Actions', () => {
    expect(getSwipeActionsDrag(input({ delta: -260 })).offset).toBe(-170)
    const none = getSwipeActionsDrag(input({ delta: 100, sizes: { start: 0, end: 160 } }))
    expect(none).toMatchObject({ offset: 10, side: 'start', size: 0, progress: 0 })
  })

  it('starts from the open side, and resists past the closed position', () => {
    expect(getSwipeActionsDrag(input({ openSide: 'end', delta: 60 })).offset).toBe(-100)
    expect(getSwipeActionsDrag(input({ openSide: 'end', delta: 260 }))).toMatchObject({
      offset: 10,
      size: 0,
    })
  })

  it('follows the pointer to the width of the Root with a full swipe action', () => {
    expect(getSwipeActionsDrag(input({ ...END_FULL, delta: -300 })).offset).toBe(-300)
    expect(getSwipeActionsDrag(input({ ...END_FULL, delta: -500 })).offset).toBe(-400)
  })

  it('arms at the threshold and disarms below it', () => {
    const at = (delta: number) => getSwipeActionsDrag(input({ ...END_FULL, delta })).fullSwipeSide
    expect([at(-239), at(-240), at(-239)]).toEqual([null, 'end', null])
    expect(getSwipeActionsDrag(input({ delta: -300 })).fullSwipeSide).toBe(null)
  })

  it('does not arm a side as wide as the threshold by opening it', () => {
    const at = (delta: number) =>
      getSwipeActionsDrag(input({ ...END_FULL, delta, sizes: { start: 0, end: 260 } }))
        .fullSwipeSide
    expect([at(-260), at(-289), at(-290)]).toEqual([null, null, 'end'])
  })

  it('keeps the margin of a side that fills almost the whole Root', () => {
    const at = (delta: number) =>
      getSwipeActionsDrag(
        input({ ...END_FULL, openSide: 'end', delta, sizes: { start: 0, end: 390 } }),
      ).fullSwipeSide
    expect([at(-10), at(-29), at(-30)]).toEqual([null, null, 'end'])
  })
})

describe('getSwipeActionsRelease', () => {
  it.each([
    { name: 'half the width', given: { delta: -80 }, openSide: null },
    { name: 'more than half the width', given: { delta: -81 }, openSide: 'end' },
    { name: 'the start side', given: { delta: 41 }, openSide: 'start' },
    { name: 'the end side right to left', given: { delta: 81, rtl: true }, openSide: 'end' },
    { name: 'a flick toward opening', given: { delta: -20, velocity: -0.5 }, openSide: 'end' },
    {
      name: 'a flick right to left',
      given: { delta: 20, velocity: 0.5, rtl: true },
      openSide: 'end',
    },
    { name: 'a slow short drag', given: { delta: -20, velocity: -0.49 }, openSide: null },
    { name: 'a fast twitch', given: { delta: -9, velocity: -2 }, openSide: null },
    { name: 'a flick back', given: { delta: -150, velocity: 0.6 }, openSide: null },
    {
      name: 'an open row moved less than half',
      given: { openSide: 'end', delta: 79 },
      openSide: 'end',
    },
    { name: 'an open row moved past half', given: { openSide: 'end', delta: 80 }, openSide: null },
    {
      name: 'an open row flicked closed',
      given: { openSide: 'end', delta: 20, velocity: 0.5 },
      openSide: null,
    },
    {
      name: 'an open row dragged through the closed position',
      given: { openSide: 'end', delta: 300, velocity: 2 },
      openSide: null,
    },
    {
      name: 'a side without Actions',
      given: { delta: 200, velocity: 2, sizes: { start: 0, end: 160 } },
      openSide: null,
    },
  ] as const)('settles $name at $openSide', ({ given, openSide }) => {
    expect(release(given)).toEqual({ openSide, fullSwipeSide: null })
  })

  it('runs the full swipe action by distance and never by velocity', () => {
    expect(release({ ...END_FULL, delta: -240 })).toEqual({ openSide: null, fullSwipeSide: 'end' })
    expect(release({ ...END_FULL, delta: -200, velocity: -5 })).toEqual({
      openSide: 'end',
      fullSwipeSide: null,
    })
  })

  it('does not run it when the pointer flicks back', () => {
    expect(release({ ...END_FULL, delta: -300, velocity: 0.5 })).toEqual({
      openSide: null,
      fullSwipeSide: null,
    })
  })

  it('leaves an open side open for its full swipe action', () => {
    expect(release({ ...END_FULL, openSide: 'end', delta: -100 })).toEqual({
      openSide: 'end',
      fullSwipeSide: 'end',
    })
  })
})

it('leaves the edges of the screen to the browser', () => {
  expect([14, 15, 360, 361].map((x) => isSwipeActionsEdgeTouch(x, 375))).toEqual([
    true,
    false,
    false,
    true,
  ])
})

it('warns for an unnamed Action and a second full swipe action on one side', () => {
  expect(getSwipeActionsWarnings({ named: [true], fullSwipes: { start: 1, end: 1 } })).toEqual([])
  expect(
    getSwipeActionsWarnings({ named: [true, false], fullSwipes: { start: 0, end: 2 } }),
  ).toEqual([SWIPE_ACTIONS_NAME_WARNING, SWIPE_ACTIONS_FULL_SWIPE_WARNING])
})
