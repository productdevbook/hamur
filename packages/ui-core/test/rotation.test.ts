import { describe, expect, it } from 'vitest'
import { getRotationStatus, reduceRotation } from '../src/rotation'

const playing = { playing: true, userStarted: false, pressed: false }
const stopped = { playing: false, userStarted: false, pressed: false }

describe('reduceRotation', () => {
  it('holds without changing `playing`', () => {
    expect(reduceRotation(playing, { type: 'hold', hold: 'pressed', held: true })).toEqual({
      state: { playing: true, userStarted: false, pressed: true },
      change: null,
    })
  })

  it.each([
    { type: 'focus-visible-in', reason: 'focus-in' },
    { type: 'control-press', reason: 'autoplay-press' },
    { type: 'reduced-motion', reason: 'initial' },
    { type: 'autoplay-stop', reason: 'autoplay' },
    { type: 'stop', reason: 'imperative-action' },
  ] as const)('stops on $type with the reason $reason', ({ type, reason }) => {
    expect(reduceRotation(playing, { type })).toEqual({
      state: stopped,
      change: { playing: false, reason },
    })
  })

  it('stops on navigation with its own reason', () => {
    expect(
      reduceRotation(playing, { type: 'user-navigation', reason: 'next-press' }).change,
    ).toEqual({ playing: false, reason: 'next-press' })
  })

  it('lets keyboard focus pass once its control started it, until it is stopped', () => {
    const started = reduceRotation(stopped, { type: 'control-press' })
    expect(started.state).toMatchObject({ playing: true, userStarted: true })
    expect(reduceRotation(started.state, { type: 'focus-visible-in' }).change).toBe(null)

    const again = reduceRotation(started.state, { type: 'stop' })
    const played = reduceRotation(again.state, { type: 'play' })
    expect(played.change).toEqual({ playing: true, reason: 'imperative-action' })
    expect(reduceRotation(played.state, { type: 'focus-visible-in' }).change).toEqual({
      playing: false,
      reason: 'focus-in',
    })
  })

  it('asks for no change that is already so', () => {
    expect(reduceRotation(stopped, { type: 'stop' })).toEqual({ state: stopped, change: null })
  })

  it('takes a controlled `playing` without reporting it', () => {
    const started = { ...playing, userStarted: true }
    expect(reduceRotation(started, { type: 'sync', playing: false })).toEqual({
      state: stopped,
      change: null,
    })
  })
})

describe('getRotationStatus', () => {
  it.each([
    { on: true, held: false, status: { rotating: true, paused: false, ariaLive: 'off' } },
    { on: true, held: true, status: { rotating: false, paused: true, ariaLive: 'polite' } },
    { on: false, held: true, status: { rotating: false, paused: false, ariaLive: 'polite' } },
  ])('is $status.ariaLive with on $on and held $held', ({ on, held, status }) => {
    expect(getRotationStatus(on, held)).toEqual(status)
  })
})
