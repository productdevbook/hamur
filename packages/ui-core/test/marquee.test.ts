import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MARQUEE_LABELS,
  MARQUEE_CSS,
  MARQUEE_MAX_COPIES,
  REASONS,
  createMarqueePlayingChangeDetails,
  getInitialMarqueePlaybackState,
  getMarqueeCopyCount,
  getMarqueeDuration,
  getMarqueeIterationCount,
  getMarqueeLabels,
  getMarqueeMotionStatus,
  getMarqueePlayControlName,
  getMarqueeRevealTime,
  getMarqueeTimeAfterDuration,
  getMarqueeTimeAfterReverse,
  getMarqueeTotalDuration,
  getMarqueeTranslate,
  isMarqueeOverflowing,
  isMarqueePlayControlNamed,
  reduceMarqueePlayback,
  resolveMarqueeLoopCount,
  resolveMarqueeSpeed,
} from '../src'
import type { MarqueePlaybackState } from '../src'

const playing = getInitialMarqueePlaybackState(true)

describe('marquee labels', () => {
  it('merges the overrides over the English defaults', () => {
    expect(getMarqueeLabels(undefined)).toEqual(DEFAULT_MARQUEE_LABELS)
    expect(getMarqueeLabels({ pause: 'Pausar' })).toEqual({
      pause: 'Pausar',
      play: 'Start scrolling',
    })
  })

  it('names the PlayControl by what pressing it does', () => {
    expect(getMarqueePlayControlName(DEFAULT_MARQUEE_LABELS, true)).toBe('Pause scrolling')
    expect(getMarqueePlayControlName(DEFAULT_MARQUEE_LABELS, false)).toBe('Start scrolling')
  })

  it('treats a label, a labelledby or visible text as a name', () => {
    const none = { label: undefined, labelledBy: undefined, text: '  ' }
    expect(isMarqueePlayControlNamed(none)).toBe(false)
    expect(isMarqueePlayControlNamed({ ...none, text: 'Pause' })).toBe(true)
    expect(isMarqueePlayControlNamed({ ...none, label: 'x' })).toBe(true)
    expect(isMarqueePlayControlNamed({ ...none, labelledBy: 'id' })).toBe(true)
  })
})

describe('getMarqueeCopyCount', () => {
  it('fills the Viewport with copies of the pitch', () => {
    const base = { contentSize: 312, gap: 24, overflowOnly: false }
    expect(getMarqueeCopyCount({ ...base, viewportSize: 400 })).toEqual({
      count: 2,
      capped: false,
    })
    expect(getMarqueeCopyCount({ ...base, viewportSize: 800 }).count).toBe(3)
    expect(getMarqueeCopyCount({ ...base, viewportSize: 200 }).count).toBe(1)
    expect(getMarqueeCopyCount({ ...base, viewportSize: 0 }).count).toBe(1)
  })

  it('draws no copies for an empty content', () => {
    expect(
      getMarqueeCopyCount({ viewportSize: 400, contentSize: 0, gap: 0, overflowOnly: false }),
    ).toEqual({ count: 0, capped: false })
  })

  it('draws no copies with overflowOnly while the content fits', () => {
    const fits = { viewportSize: 400, contentSize: 400, gap: 24, overflowOnly: true }
    expect(getMarqueeCopyCount(fits).count).toBe(0)
    expect(getMarqueeCopyCount({ ...fits, contentSize: 401 }).count).toBe(1)
    expect(isMarqueeOverflowing({ viewportSize: 400, contentSize: 400 })).toBe(false)
    expect(isMarqueeOverflowing({ viewportSize: 400, contentSize: 401 })).toBe(true)
  })

  it('caps the copies', () => {
    expect(
      getMarqueeCopyCount({ viewportSize: 400, contentSize: 2, gap: 0, overflowOnly: false }),
    ).toEqual({ count: MARQUEE_MAX_COPIES, capped: true })
    expect(
      getMarqueeCopyCount({ viewportSize: 100, contentSize: 2, gap: 0, overflowOnly: false }),
    ).toEqual({ count: 50, capped: false })
  })
})

describe('marquee timing', () => {
  it('moves one pitch per pass at the speed', () => {
    expect(getMarqueeDuration(336, 50)).toBeCloseTo(6.72)
    expect(getMarqueeDuration(336, 0)).toBeCloseTo(6.72)
    expect(getMarqueeDuration(0.5, 50)).toBe(0)
  })

  it('reads an invalid speed as 50 and an invalid loopCount as Infinity', () => {
    expect(resolveMarqueeSpeed(-1)).toBe(50)
    expect(resolveMarqueeSpeed(Number.NaN)).toBe(50)
    expect(resolveMarqueeSpeed(Infinity)).toBe(50)
    expect(resolveMarqueeSpeed(30)).toBe(30)
    expect(resolveMarqueeLoopCount(-1)).toBe(Infinity)
    expect(resolveMarqueeLoopCount(Number.NaN)).toBe(Infinity)
    expect(resolveMarqueeLoopCount(0)).toBe(0)
    expect(resolveMarqueeLoopCount(2)).toBe(2)
  })

  it('writes the iteration count', () => {
    expect(getMarqueeIterationCount(Infinity)).toBe('infinite')
    expect(getMarqueeIterationCount(2)).toBe('2')
    expect(getMarqueeIterationCount(-3)).toBe('infinite')
  })

  it('totals the run for the no-control warning', () => {
    expect(getMarqueeTotalDuration(Infinity, 0)).toBe(Infinity)
    expect(getMarqueeTotalDuration(1, 4)).toBe(4)
    expect(getMarqueeTotalDuration(2, 4)).toBe(8)
    expect(getMarqueeTotalDuration(0, 4)).toBe(0)
  })

  it('translates toward the inline start, logically', () => {
    expect(getMarqueeTranslate('horizontal', 'ltr')).toBe('calc(-100% - var(--marquee-gap)) 0')
    expect(getMarqueeTranslate('horizontal', 'rtl')).toBe('calc(100% + var(--marquee-gap)) 0')
    expect(getMarqueeTranslate('vertical', 'rtl')).toBe('0 calc(-100% - var(--marquee-gap))')
  })

  it('ships one keyframes rule', () => {
    expect(MARQUEE_CSS).toBe(
      '@keyframes base-ui-marquee{from{translate:0 0}to{translate:var(--marquee-translate)}}',
    )
  })
})

describe('reduceMarqueePlayback', () => {
  it('holds on hover and a touch press without changing playing', () => {
    const hovered = reduceMarqueePlayback(playing, { type: 'hover-start' })
    expect(hovered.change).toBe(null)
    expect(getMarqueeMotionStatus(hovered.state, true, true)).toEqual({
      moving: false,
      paused: true,
    })
    const released = reduceMarqueePlayback(hovered.state, { type: 'hover-end' })
    expect(getMarqueeMotionStatus(released.state, true, true)).toEqual({
      moving: true,
      paused: false,
    })
    const pressed = reduceMarqueePlayback(playing, { type: 'press-start' })
    expect(pressed.change).toBe(null)
    expect(getMarqueeMotionStatus(pressed.state, true, true).paused).toBe(true)
    expect(reduceMarqueePlayback(pressed.state, { type: 'press-end' }).state.pressed).toBe(false)
  })

  it('stops on keyboard focus unless the PlayControl started the motion', () => {
    expect(reduceMarqueePlayback(playing, { type: 'focus-visible-in' }).change).toEqual({
      playing: false,
      reason: REASONS.focusIn,
    })
    const stopped = { ...playing, playing: false }
    const started = reduceMarqueePlayback(stopped, { type: 'control-press' })
    expect(started.change).toEqual({ playing: true, reason: REASONS.triggerPress })
    expect(started.state.userStarted).toBe(true)
    expect(reduceMarqueePlayback(started.state, { type: 'focus-visible-in' }).change).toBe(null)
    const hovered = reduceMarqueePlayback(started.state, { type: 'hover-start' }).state
    expect(getMarqueeMotionStatus(hovered, true, true)).toEqual({ moving: true, paused: false })
  })

  it('toggles with the PlayControl', () => {
    const paused = reduceMarqueePlayback(playing, { type: 'control-press' })
    expect(paused.change).toEqual({ playing: false, reason: REASONS.triggerPress })
    expect(paused.state.userStarted).toBe(false)
  })

  it('stops for reduced motion at mount and when it turns on', () => {
    expect(reduceMarqueePlayback(playing, { type: 'reduced-motion-initial' }).change).toEqual({
      playing: false,
      reason: REASONS.initial,
    })
    expect(reduceMarqueePlayback(playing, { type: 'reduced-motion-change' }).change).toEqual({
      playing: false,
      reason: 'reduced-motion',
    })
    const stopped = { ...playing, playing: false }
    expect(reduceMarqueePlayback(stopped, { type: 'reduced-motion-change' }).change).toBe(null)
  })

  it('completes, then a press restarts from the start', () => {
    const done = reduceMarqueePlayback(playing, { type: 'complete' })
    expect(done.change).toEqual({ playing: false, reason: REASONS.complete })
    expect(done.state.completed).toBe(true)
    const again = reduceMarqueePlayback(done.state, { type: 'control-press' })
    expect(again.change).toEqual({ playing: true, reason: REASONS.triggerPress })
    expect(again.state).toMatchObject({ completed: false, userStarted: true })
    expect(again.restart).toBe(true)
  })

  it('plays, pauses and restarts imperatively', () => {
    const stopped = { ...playing, playing: false }
    expect(reduceMarqueePlayback(stopped, { type: 'play' }).change).toEqual({
      playing: true,
      reason: REASONS.imperativeAction,
    })
    expect(reduceMarqueePlayback(playing, { type: 'pause' }).change).toEqual({
      playing: false,
      reason: REASONS.imperativeAction,
    })
    const restart = reduceMarqueePlayback(playing, { type: 'restart' })
    expect(restart.change).toBe(null)
    expect(restart.restart).toBe(true)
    const done: MarqueePlaybackState = { ...stopped, completed: true }
    const restarted = reduceMarqueePlayback(done, { type: 'restart' })
    expect(restarted.change).toEqual({ playing: true, reason: REASONS.imperativeAction })
    expect(restarted.state.completed).toBe(false)
  })

  it('takes a controlled playing', () => {
    const started = { ...playing, userStarted: true }
    const synced = reduceMarqueePlayback(started, { type: 'sync', playing: false })
    expect(synced.change).toBe(null)
    expect(synced.state).toMatchObject({ playing: false, userStarted: false })
    const done: MarqueePlaybackState = { ...playing, playing: false, completed: true }
    const resumed = reduceMarqueePlayback(done, { type: 'sync', playing: true })
    expect(resumed.state.completed).toBe(false)
    expect(resumed.restart).toBe(true)
  })

  it('does not move before measurement or when it cannot move', () => {
    expect(getMarqueeMotionStatus(playing, false, true).moving).toBe(false)
    expect(getMarqueeMotionStatus(playing, true, false).moving).toBe(false)
  })
})

describe('marquee seeking', () => {
  it('keeps the position across a new duration', () => {
    expect(getMarqueeTimeAfterDuration(1500, 6000, 3000)).toBe(750)
    expect(getMarqueeTimeAfterDuration(7500, 6000, 3000)).toBe(3750)
    expect(getMarqueeTimeAfterDuration(1500, 0, 3000)).toBe(0)
  })

  it('keeps the position across a flip of the direction', () => {
    expect(getMarqueeTimeAfterReverse(1500, 6000)).toBe(4500)
    expect(getMarqueeTimeAfterReverse(7500, 6000)).toBe(10500)
    expect(getMarqueeTimeAfterReverse(6000, 6000)).toBe(6000)
  })

  it('seeks the least to bring a focused item fully inside the Viewport', () => {
    const base = {
      viewportSize: 400,
      pitch: 400,
      duration: 8000,
      direction: 'ltr' as const,
      reverse: false,
    }
    expect(getMarqueeRevealTime({ ...base, currentTime: 2000, itemStart: 10, itemEnd: 70 })).toBe(
      null,
    )
    expect(getMarqueeRevealTime({ ...base, currentTime: 2000, itemStart: -40, itemEnd: 20 })).toBe(
      1200,
    )
    expect(getMarqueeRevealTime({ ...base, currentTime: 2000, itemStart: 380, itemEnd: 440 })).toBe(
      2800,
    )
    expect(getMarqueeRevealTime({ ...base, currentTime: 10000, itemStart: -40, itemEnd: 20 })).toBe(
      9200,
    )
  })

  it('reveals in reverse and in RTL', () => {
    const base = { viewportSize: 400, pitch: 400, duration: 8000, currentTime: 6000 }
    expect(
      getMarqueeRevealTime({
        ...base,
        direction: 'ltr',
        reverse: true,
        itemStart: -40,
        itemEnd: 20,
      }),
    ).toBe(6800)
    expect(
      getMarqueeRevealTime({
        ...base,
        currentTime: 2000,
        direction: 'rtl',
        reverse: false,
        itemStart: 380,
        itemEnd: 440,
      }),
    ).toBe(1200)
  })
})

describe('createMarqueePlayingChangeDetails', () => {
  it('is cancelable except on completion', () => {
    const press = createMarqueePlayingChangeDetails(REASONS.triggerPress)
    press.cancel()
    expect(press.isCanceled).toBe(true)
    const complete = createMarqueePlayingChangeDetails(REASONS.complete)
    complete.cancel()
    expect(complete.isCanceled).toBe(false)
  })
})
