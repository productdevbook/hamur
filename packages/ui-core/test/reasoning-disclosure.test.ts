import { describe, expect, it } from 'vitest'
import {
  REASONING_DISCLOSURE_DURATION_WARNING,
  REASONING_DISCLOSURE_STARTED_AT_WARNING,
  createReasoningDisclosurePolicy,
  getReasoningDisclosureCloseDelay,
  getReasoningDisclosureElapsed,
  getReasoningDisclosureMessage,
  getReasoningDisclosureTickDelay,
  getReasoningDisclosureTime,
  getReasoningDisclosureTimeText,
  getReasoningDisclosureWarnings,
  reduceReasoningDisclosure,
  startReasoningDisclosureClock,
} from '../src/reasoning-disclosure'
import type { ReasoningDisclosureRunStatus } from '../src/reasoning-disclosure'
import { TIMER_MAX_DELAY } from '../src/timer'

/** A block under the policy, whose app follows every request unless `ignores`. */
function block({
  open = false,
  startedOpen = false,
  openWhileRunning = true,
  closeWhenDone = true,
  ignores = false,
} = {}) {
  let policy = createReasoningDisclosurePolicy(startedOpen)
  let isOpen = open || startedOpen
  const requests: boolean[] = []
  const send = (event: Parameters<typeof reduceReasoningDisclosure>[1]) => {
    const step = reduceReasoningDisclosure(policy, event)
    policy = step.policy
    if (step.request === null) return
    requests.push(step.request)
    if (!ignores) set(step.request)
  }
  const set = (next: boolean) => {
    isOpen = next
    send({ type: 'open-change', open: next })
  }
  return {
    requests,
    set,
    get open() {
      return isOpen
    },
    get closing() {
      return policy.closing
    },
    status: (status: ReasoningDisclosureRunStatus) =>
      send({ type: 'status', status, open: isOpen, openWhileRunning, closeWhenDone }),
    choose: () => send({ type: 'choice' }),
    cancelOpen: () => send({ type: 'open-canceled' }),
    due: () => send({ type: 'close-due', open: isOpen, closeWhenDone }),
  }
}

it('writes the time in the first locale of a list', () => {
  expect(getReasoningDisclosureTimeText(5000, ['de-DE', 'en-US'])).toBe('5 Sekunden')
  expect(getReasoningDisclosureTimeText(5000, [])).toBe(
    getReasoningDisclosureTimeText(5000, undefined),
  )
})

describe('reduceReasoningDisclosure', () => {
  it('opens for a run and closes once the delay after it has passed', () => {
    const run = block()
    run.status('running')
    expect(run.open).toBe(true)
    expect(run.closing).toBe(false)
    run.status('done')
    expect(run.closing).toBe(true)
    expect(run.open).toBe(true)
    run.due()
    expect(run.open).toBe(false)
    run.status('running')
    expect(run.requests).toEqual([true, false, true])
  })

  it.each([
    { name: 'without `openWhileRunning`', given: { openWhileRunning: false }, requests: [] },
    { name: 'without `closeWhenDone`', given: { closeWhenDone: false }, requests: [true] },
    { name: 'when it was open before', given: { open: true }, requests: [] },
    {
      name: 'when it was rendered open for the run',
      given: { startedOpen: true },
      requests: [false],
    },
  ])('asks for $requests $name', ({ given, requests }) => {
    const run = block(given)
    run.status('running')
    run.status('done')
    run.due()
    expect(run.requests).toEqual(requests)
  })

  it('stays open on an error', () => {
    const run = block()
    run.status('running')
    run.status('error')
    expect(run.closing).toBe(false)
    run.due()
    expect(run.open).toBe(true)
  })

  it('stays open when an error follows within the delay', () => {
    const run = block()
    run.status('running')
    run.status('done')
    run.status('error')
    run.due()
    expect(run.open).toBe(true)
  })

  it('goes on being the run`s when another run starts within the delay', () => {
    const run = block()
    run.status('running')
    run.status('done')
    run.status('running')
    expect(run.closing).toBe(false)
    run.status('done')
    run.due()
    expect(run.requests).toEqual([true, false])
  })

  it.each(['running', 'done'] as const)('stays open after a choice while %s, for good', (when) => {
    const run = block()
    run.status('running')
    if (when === 'running') run.choose()
    run.status('done')
    if (when === 'done') run.choose()
    expect(run.closing).toBe(false)
    run.due()
    run.status('running')
    run.status('done')
    run.due()
    expect(run.requests).toEqual([true])
  })

  it('does not open again once the reader has closed it', () => {
    const run = block()
    run.status('running')
    run.choose()
    run.set(false)
    run.status('done')
    run.status('running')
    expect(run.requests).toEqual([true])
  })

  it('leaves alone what the app opened after closing it, and opens again for the next run', () => {
    const run = block()
    run.status('running')
    run.set(false)
    run.set(true)
    run.status('done')
    expect(run.closing).toBe(false)
    run.set(false)
    run.status('running')
    expect(run.requests).toEqual([true, true])
  })

  it.each([
    { name: 'canceled', cancels: true },
    { name: 'ignored', cancels: false },
  ])('does not close what the app opened later, after it $name the opening', ({ cancels }) => {
    const run = block({ ignores: true })
    run.status('running')
    if (cancels) {
      run.cancelOpen()
      run.set(true)
      run.status('done')
    } else {
      run.status('done')
      run.set(true)
    }
    run.due()
    expect(run.requests).toEqual([true])
  })

  it.each(['done', 'error'] as const)('does nothing for a block that mounts %s', (status) => {
    const run = block()
    run.status(status)
    run.due()
    expect(run.requests).toEqual([])
  })
})

describe('getReasoningDisclosureCloseDelay', () => {
  it.each([
    { closeDelay: 500, delay: 500 },
    { closeDelay: -1, delay: 0 },
    { closeDelay: Number.NaN, delay: 1000 },
    { closeDelay: TIMER_MAX_DELAY, delay: TIMER_MAX_DELAY },
    { closeDelay: Infinity, delay: null },
  ])('is $delay for $closeDelay', ({ closeDelay, delay }) => {
    expect(getReasoningDisclosureCloseDelay(closeDelay)).toBe(delay)
  })
})

describe('the time', () => {
  it.each([
    { name: 'from now', startedAt: undefined, elapsed: 1500 },
    { name: 'from `startedAt`', startedAt: 7000, elapsed: 4500 },
    { name: 'from now for a start in the future', startedAt: 90000, elapsed: 1500 },
    { name: 'from now for no time at all', startedAt: Number.NaN, elapsed: 1500 },
  ])('is measured $name', ({ startedAt, elapsed }) => {
    const clock = startReasoningDisclosureClock({ now: 200, epoch: 10000, startedAt })
    expect(getReasoningDisclosureElapsed(clock, 1700)).toBe(elapsed)
  })

  it('is at least a millisecond', () => {
    const clock = startReasoningDisclosureClock({ now: 200, epoch: 0, startedAt: undefined })
    expect(getReasoningDisclosureElapsed(clock, 200)).toBe(1)
  })

  it.each([
    { elapsed: 1, delay: 1000 },
    { elapsed: 999, delay: 2 },
    { elapsed: 1000, delay: 1 },
    { elapsed: 1001, delay: 1000 },
  ])('changes $delay ms after $elapsed', ({ elapsed, delay }) => {
    expect(getReasoningDisclosureTickDelay(elapsed)).toBe(delay)
    const before = getReasoningDisclosureTimeText(elapsed + delay - 1, 'en-US')
    expect(before).toBe(getReasoningDisclosureTimeText(elapsed, 'en-US'))
    expect(getReasoningDisclosureTimeText(elapsed + delay, 'en-US')).not.toBe(before)
  })

  it.each([
    { duration: 5000, measured: 1000, time: 5000 },
    { duration: 0, measured: 1000, time: 0 },
    { duration: undefined, measured: 1000, time: 1000 },
    { duration: -1, measured: 1000, time: 1000 },
    { duration: Number.NaN, measured: undefined, time: undefined },
  ])('is $time for a duration of $duration and $measured measured', (row) => {
    expect(getReasoningDisclosureTime(row.duration, row.measured)).toBe(row.time)
  })

  it.each([
    { time: undefined, locale: 'en-US', text: '' },
    { time: 1, locale: 'en-US', text: '1 second' },
    { time: 1001, locale: 'en-US', text: '2 seconds' },
    { time: 59001, locale: 'en-US', text: '1 minute' },
    { time: 65000, locale: 'en-US', text: '1 minute, 5 seconds' },
    { time: 65000, locale: 'de-DE', text: '1 Minute, 5 Sekunden' },
    { time: 90000000, locale: 'en-US', text: '25 hours' },
  ])('reads "$text" for $time in $locale', ({ time, locale, text }) => {
    expect(getReasoningDisclosureTimeText(time, locale)).toBe(text)
  })
})

describe('getReasoningDisclosureMessage', () => {
  it.each([
    { status: 'done', time: 4000, labels: undefined, message: 'Finished after 4 seconds' },
    { status: 'error', time: 4000, labels: undefined, message: 'Failed after 4 seconds' },
    { status: 'done', time: undefined, labels: undefined, message: 'Finished' },
    { status: 'error', time: undefined, labels: undefined, message: 'Failed' },
    { status: 'done', time: 4000, labels: { done: 'Searched' }, message: 'Searched' },
    { status: 'done', time: 4000, labels: { done: '' }, message: '' },
    { status: 'error', time: 4000, labels: { done: '' }, message: 'Failed after 4 seconds' },
  ] as const)('says "$message" for $status after $time', ({ status, time, labels, message }) => {
    expect(getReasoningDisclosureMessage({ status, time, labels, locale: 'en-US' })).toBe(message)
  })
})

describe('getReasoningDisclosureWarnings', () => {
  it.each([
    { name: 'nothing', facts: { startedAt: undefined, duration: undefined }, warnings: [] },
    { name: 'a clock a little ahead', facts: { startedAt: 5000, duration: 0 }, warnings: [] },
    {
      name: 'a start in the future',
      facts: { startedAt: 5001, duration: undefined },
      warnings: [REASONING_DISCLOSURE_STARTED_AT_WARNING],
    },
    {
      name: 'a negative duration',
      facts: { startedAt: undefined, duration: -1 },
      warnings: [REASONING_DISCLOSURE_DURATION_WARNING],
    },
  ])('warns about $name', ({ facts, warnings }) => {
    expect(getReasoningDisclosureWarnings({ ...facts, epoch: 0 })).toEqual(warnings)
  })
})
