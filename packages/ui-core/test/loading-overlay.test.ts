import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOADING_OVERLAY_LABELS,
  LOADING_OVERLAY_CONTENT_WARNING,
  LOADING_OVERLAY_DEFAULTS,
  LOADING_OVERLAY_NESTED_WARNING,
  LOADING_OVERLAY_OVERLAY_WARNING,
  createLoadingOverlayTiming,
  getLoadingOverlayLabels,
  getLoadingOverlayWait,
  getLoadingOverlayWarnings,
  isLoadingOverlayBlocked,
  reduceLoadingOverlayTiming,
} from '../src/loading-overlay'
import type { LoadingOverlayTiming, LoadingOverlayTimingInput } from '../src/loading-overlay'

const input = (
  now: number,
  loading: boolean,
  given: Partial<LoadingOverlayTimingInput> = {},
): LoadingOverlayTimingInput => ({
  loading,
  now,
  delay: 200,
  minDuration: 500,
  exiting: false,
  ...given,
})

/** Reads the timing at each step, from `from`, and returns the phase and the wait after each. */
function run(
  steps: [now: number, loading: boolean, given?: Partial<LoadingOverlayTimingInput>][],
  from: LoadingOverlayTiming = createLoadingOverlayTiming(false),
) {
  let timing = from
  return steps.map(([now, loading, given]) => {
    const at = input(now, loading, given)
    timing = reduceLoadingOverlayTiming(timing, at)
    return [timing.phase, getLoadingOverlayWait(timing, at)]
  })
}

describe('LOADING_OVERLAY_DEFAULTS', () => {
  it('waits 200 ms and stays 500', () => {
    expect(LOADING_OVERLAY_DEFAULTS).toEqual({ loading: false, delay: 200, minDuration: 500 })
  })
})

describe('reduceLoadingOverlayTiming', () => {
  it('shows nothing for a load shorter than the delay', () => {
    expect(
      run([
        [1000, true],
        [1199, true],
        [1199, false],
        [1200, false],
      ]),
    ).toEqual([
      ['waiting', 200],
      ['waiting', 1],
      ['idle', null],
      ['idle', null],
    ])
  })

  it('shows at the delay and goes at once when it stayed long enough', () => {
    expect(
      run([
        [1000, true],
        [1200, true],
        [1700, false],
      ]),
    ).toEqual([
      ['waiting', 200],
      ['shown', null],
      ['idle', null],
    ])
  })

  it('holds the overlay until the minimum duration', () => {
    expect(
      run([
        [1000, true],
        [1200, true],
        [1300, false],
        [1699, false],
        [1700, false],
      ]).slice(2),
    ).toEqual([
      ['holding', 400],
      ['holding', 1],
      ['idle', null],
    ])
  })

  it('keeps the clock of an overlay that is held when it loads again', () => {
    expect(
      run([
        [1000, true],
        [1200, true],
        [1300, false],
        [1400, true],
        [1500, false],
        [1700, false],
      ]).slice(2),
    ).toEqual([
      ['holding', 400],
      ['shown', null],
      ['holding', 200],
      ['idle', null],
    ])
  })

  it('waits the whole delay again after a short load', () => {
    expect(
      run([
        [1000, true],
        [1100, false],
        [1150, true],
        [1300, true],
        [1350, true],
      ]).slice(2),
    ).toEqual([
      ['waiting', 200],
      ['waiting', 50],
      ['shown', null],
    ])
  })

  it('follows a change of the delay and of the minimum duration', () => {
    expect(
      run([
        [1000, true],
        [1100, true, { delay: 400 }],
        [1200, true, { delay: 400 }],
        [1200, true, { delay: 150 }],
        [1300, false],
        [1300, false, { minDuration: 100 }],
      ]).slice(1),
    ).toEqual([
      ['waiting', 300],
      ['waiting', 200],
      ['shown', null],
      ['holding', 400],
      ['idle', null],
    ])
  })

  it.each([{ delay: 0 }, { delay: -5 }, { delay: Number.NaN }])(
    'shows at once with a delay of $delay',
    ({ delay }) => {
      expect(run([[1000, true, { delay }]])).toEqual([['shown', null]])
    },
  )

  it('never shows with an infinite delay', () => {
    expect(run([[1000, true, { delay: Infinity }]])).toEqual([['waiting', null]])
  })

  it('shows at once while the last overlay exits, with a clock of its own', () => {
    expect(
      run([
        [1000, true, { exiting: true }],
        [1100, false],
      ]),
    ).toEqual([
      ['shown', null],
      ['holding', 400],
    ])
  })

  it('does not hold an overlay the server rendered', () => {
    const shown = createLoadingOverlayTiming(true)
    expect(isLoadingOverlayBlocked(shown)).toBe(true)
    expect(
      run(
        [
          [10, true],
          [20, false],
        ],
        shown,
      ),
    ).toEqual([
      ['shown', null],
      ['idle', null],
    ])
  })

  it('blocks while shown and while held only', () => {
    const phases = ['idle', 'waiting', 'shown', 'holding'] as const
    expect(phases.map((phase) => isLoadingOverlayBlocked({ phase, since: 0 }))).toEqual([
      false,
      false,
      true,
      true,
    ])
  })
})

describe('getLoadingOverlayLabels', () => {
  it('keeps the defaults for missing texts and an empty one', () => {
    expect(getLoadingOverlayLabels(undefined)).toEqual(DEFAULT_LOADING_OVERLAY_LABELS)
    expect(getLoadingOverlayLabels({ loading: undefined, loaded: '' })).toEqual({
      loading: 'Loading',
      loaded: '',
    })
  })
})

describe('getLoadingOverlayWarnings', () => {
  it('warns for a missing part and an Overlay inside the Content', () => {
    expect(getLoadingOverlayWarnings({ content: true, overlay: true, nested: false })).toEqual([])
    expect(getLoadingOverlayWarnings({ content: false, overlay: false, nested: false })).toEqual([
      LOADING_OVERLAY_CONTENT_WARNING,
      LOADING_OVERLAY_OVERLAY_WARNING,
    ])
    expect(getLoadingOverlayWarnings({ content: true, overlay: true, nested: true })).toEqual([
      LOADING_OVERLAY_NESTED_WARNING,
    ])
  })
})
