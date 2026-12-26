// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_TIMER_LABELS } from '@hamur/ui-core'
import type { TimerValue } from '@hamur/ui-core'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { TimerController } from '../src/timer'
import type { TimerControllerParams } from '../src/timer'

/**
 * The clock of Timer without a framework: a small adapter stores the value, calls `sync()` after
 * each change and renders the snapshot's text. The behavior tests cover the same paths through
 * every adapter.
 */

const START = Date.UTC(2026, 0, 1)

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'],
  })
  vi.setSystemTime(START)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  resetWarnings()
  setVisibility('visible')
})

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

async function flush() {
  await Promise.resolve()
}

function setup(overrides: Partial<TimerControllerParams> = {}, controlled = false) {
  const root = document.createElement('div')
  const status = document.createElement('div')
  root.append(status)
  document.body.append(root)
  const onValueChange = vi.fn()
  const onTick = vi.fn()
  const onComplete = vi.fn()
  const params: TimerControllerParams = {
    mode: 'countdown',
    duration: 300000,
    target: undefined,
    value: { elapsed: 0, startedAt: null },
    autoStart: false,
    interval: 1000,
    largestUnit: 'days',
    overtime: false,
    announce: [],
    locale: 'en-US',
    labels: DEFAULT_TIMER_LABELS,
    now: () => Date.now(),
    disabled: false,
    setValue(value: TimerValue, details) {
      onValueChange(value, details)
      if (!controlled && !details.isCanceled) {
        params.value = value
        queueMicrotask(() => controller.sync())
      }
    },
    onTick,
    onComplete,
    ...overrides,
  }
  const controller = new TimerController(() => params)
  controller.setStatusElement(status)
  controller.getSnapshot()
  controller.sync()
  controller.mount(root)
  const text = () => controller.getSnapshot().formatted
  return { controller, params, status, onValueChange, onTick, onComplete, text }
}

describe('TimerController', () => {
  it('draws the time without the clock before mount', () => {
    const params = {
      mode: 'countdown',
      duration: 300000,
      value: { elapsed: 1000, startedAt: START - 60000 },
      largestUnit: 'days',
      interval: 1000,
      locale: 'en-US',
      labels: DEFAULT_TIMER_LABELS,
      now: () => {
        throw new Error('read the clock')
      },
    } as unknown as TimerControllerParams
    const controller = new TimerController(() => params)
    expect(controller.getSnapshot().formatted).toBe('4:59')
    expect(controller.getSnapshot().status).toBe('running')
  })

  it('leaves a target countdown pending before mount', () => {
    const params = {
      mode: 'countdown',
      target: START + 60000,
      value: { elapsed: 0, startedAt: null },
      largestUnit: 'days',
      interval: 1000,
      labels: DEFAULT_TIMER_LABELS,
      now: () => Date.now(),
    } as unknown as TimerControllerParams
    const snapshot = new TimerController(() => params).getSnapshot()
    expect(snapshot.pending).toBe(true)
    expect(snapshot.formatted).toBe('')
    expect(snapshot.datetime).toBe(undefined)
  })

  it('rounds a countdown up and schedules one timeout per change', async () => {
    const { controller, text, onTick } = setup()
    controller.actions.start()
    await flush()
    expect(text()).toBe('5:00')
    vi.advanceTimersByTime(999)
    expect(text()).toBe('5:00')
    vi.advanceTimersByTime(1)
    expect(text()).toBe('4:59')
    expect(onTick).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(2)
  })

  it('calls onTick when an action changes the shown time', async () => {
    const { controller, onTick } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(2000)
    onTick.mockClear()
    controller.actions.reset()
    await flush()
    expect(onTick.mock.calls.map((call) => call[0].total)).toEqual([300000])
  })

  it('rounds a stopwatch down', async () => {
    const { controller, text } = setup({ mode: 'stopwatch', duration: undefined })
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(999)
    expect(text()).toBe('0:00')
    vi.advanceTimersByTime(1)
    expect(text()).toBe('0:01')
    expect(vi.getTimerCount()).toBe(1)
  })

  it('schedules nothing while idle or paused', async () => {
    const { controller } = setup()
    expect(vi.getTimerCount()).toBe(0)
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(600)
    controller.actions.pause()
    await flush()
    expect(vi.getTimerCount()).toBe(0)
    expect(controller.getSnapshot().status).toBe('paused')
  })

  it('loses no time across a pause', async () => {
    const { controller, text } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(600)
    controller.actions.pause()
    await flush()
    vi.advanceTimersByTime(5000)
    controller.actions.resume()
    await flush()
    vi.advanceTimersByTime(399)
    expect(text()).toBe('5:00')
    vi.advanceTimersByTime(1)
    expect(text()).toBe('4:59')
  })

  it('shows the clock time on a late tick', async () => {
    const { controller, text } = setup()
    controller.actions.start()
    await flush()
    vi.setSystemTime(START + 2500)
    vi.advanceTimersByTime(1000)
    expect(text()).toBe('4:57')
  })

  it('completes once with the value, onComplete and the announcement in order', async () => {
    const { controller, onValueChange, onComplete, status } = setup({ duration: 2000 })
    const order: string[] = []
    onValueChange.mockImplementation((_value, details) => order.push(details.reason))
    onComplete.mockImplementation(() => order.push(`complete:${status.textContent}`))
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(2000)
    await flush()
    expect(onValueChange).toHaveBeenLastCalledWith(
      { elapsed: 2000, startedAt: null },
      expect.objectContaining({ reason: 'complete' }),
    )
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0][0].overdue).toBe(0)
    expect(order).toEqual(['imperative-action', 'complete', 'complete:'])
    expect(status.textContent).toBe('Time is up')
    expect(controller.getSnapshot().status).toBe('completed')
    vi.advanceTimersByTime(10000)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('completes once when a controlled value is never updated', () => {
    const { onComplete, controller } = setup(
      { duration: 2000, value: { elapsed: 0, startedAt: START } },
      true,
    )
    vi.advanceTimersByTime(2000)
    expect(controller.getSnapshot().status).toBe('completed')
    expect(controller.getSnapshot().formatted).toBe('0:00')
    vi.advanceTimersByTime(5000)
    controller.sync()
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('completes at mount with the overdue time for a value past its end', () => {
    const { onComplete } = setup({ duration: 2000, value: { elapsed: 0, startedAt: START - 5000 } })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0][0].overdue).toBe(3000)
  })

  it('completes on time in a hidden page and ticks once on return', async () => {
    const { controller, onTick, onComplete, text, status } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(60000)
    onTick.mockClear()
    setVisibility('hidden')
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(240000)
    await flush()
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0][0].overdue).toBe(0)
    expect(status.textContent).toBe('Time is up')
    expect(onTick).not.toHaveBeenCalled()
    setVisibility('visible')
    expect(onTick).toHaveBeenCalledTimes(1)
    expect(text()).toBe('0:00')
  })

  it('never pauses in a hidden page and says only the last crossed milestone', async () => {
    const { controller, status } = setup({ announce: [60000, 10000] })
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(180000)
    setVisibility('hidden')
    vi.advanceTimersByTime(115000)
    expect(controller.getSnapshot().status).toBe('running')
    setVisibility('visible')
    expect(status.textContent).toBe('10 seconds left')
  })

  it('resyncs on pageshow and window focus once', async () => {
    const { controller, onTick } = setup()
    controller.actions.start()
    await flush()
    setVisibility('hidden')
    vi.setSystemTime(START + 10000)
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    onTick.mockClear()
    window.dispatchEvent(new Event('pageshow'))
    window.dispatchEvent(new Event('focus'))
    expect(onTick).toHaveBeenCalledTimes(1)
    expect(controller.getSnapshot().formatted).toBe('4:50')
  })

  it('arms a long delay in steps', () => {
    const { onComplete } = setup({
      duration: undefined,
      target: START + 30 * 86400000,
      interval: 86400000,
    })
    vi.advanceTimersByTime(2147483647)
    expect(onComplete).not.toHaveBeenCalled()
    vi.advanceTimersByTime(30 * 86400000 - 2147483647)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('holds the shown time while the wall clock runs backwards', async () => {
    const { controller, text, onComplete } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(3000)
    expect(text()).toBe('4:57')
    vi.setSystemTime(Date.now() - 10000)
    vi.advanceTimersByTime(5000)
    expect(text()).toBe('4:57')
    vi.advanceTimersByTime(6000)
    expect(text()).toBe('4:56')
    vi.advanceTimersByTime(297000 - 11000 - 1)
    expect(onComplete).not.toHaveBeenCalled()
    vi.advanceTimersByTime(10001)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('believes a clock set forward', async () => {
    const { controller, text } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(3000)
    vi.setSystemTime(Date.now() + 10000)
    vi.advanceTimersByTime(1000)
    expect(text()).toBe('4:46')
  })

  it('keeps a paused target frozen when the display interval changes', () => {
    const { controller, params } = setup({ duration: undefined, target: START + 10000 })
    controller.actions.pause()
    const paused = controller.getSnapshot()
    vi.advanceTimersByTime(2000)
    params.interval = 100
    controller.sync()
    expect(controller.getSnapshot().status).toBe('paused')
    expect(controller.getSnapshot().time.total).toBe(paused.time.total)
    expect(controller.getSnapshot().formatted).toBe('0:10.0')
    controller.actions.resume()
    expect(controller.getSnapshot().status).toBe('running')
  })

  it('freezes a paused target countdown and completes at the instant', () => {
    const { controller, text, onComplete, onValueChange } = setup({
      duration: undefined,
      target: START + 10000,
    })
    expect(controller.getSnapshot().status).toBe('running')
    vi.advanceTimersByTime(2000)
    controller.actions.pause()
    expect(controller.getSnapshot().status).toBe('paused')
    vi.advanceTimersByTime(3000)
    expect(text()).toBe('0:08')
    controller.actions.resume()
    expect(text()).toBe('0:05')
    controller.actions.pause()
    vi.advanceTimersByTime(5000)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(controller.getSnapshot().status).toBe('completed')
    controller.actions.reset()
    controller.actions.restart()
    controller.actions.add(1000)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('counts past zero with overtime and completes once', async () => {
    const { controller, text, onComplete, onValueChange } = setup({
      duration: 2000,
      overtime: true,
    })
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(7000)
    expect(text()).toBe('-0:05')
    expect(controller.getSnapshot().overtime).toBe(true)
    expect(controller.getSnapshot().spoken).toBe('5 seconds over')
    expect(controller.getSnapshot().progress).toBe(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('announces milestones once and again after a restart', async () => {
    const { controller, status } = setup({ duration: 70000, announce: [60000, 10000] })
    const texts: string[] = []
    new MutationObserver(() => texts.push(status.textContent ?? '')).observe(status, {
      childList: true,
      characterData: true,
      subtree: true,
    })
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(10000)
    await flush()
    expect(status.textContent).toBe('1 minute left')
    controller.actions.restart()
    await flush()
    expect(status.textContent).toBe('')
    vi.advanceTimersByTime(10000)
    await flush()
    expect(texts.filter((text) => text === '1 minute left')).toHaveLength(2)
  })

  it('ignores an action outside its statuses and a press while disabled', () => {
    const { controller, params, onValueChange } = setup()
    controller.actions.pause()
    controller.actions.add(1000)
    controller.actions.reset()
    params.disabled = true
    controller.press('start', new MouseEvent('click'), null)
    expect(onValueChange).not.toHaveBeenCalled()
    controller.actions.start()
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('keeps a canceled start idle', async () => {
    const { controller, onValueChange } = setup()
    onValueChange.mockImplementation((_value, details) => details.cancel())
    controller.actions.start()
    await flush()
    expect(controller.getSnapshot().status).toBe('idle')
  })

  it('adds time to a running countdown', async () => {
    const { controller, text } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(10000)
    controller.actions.add(30000)
    await flush()
    expect(text()).toBe('5:20')
  })

  it('ignores a negative amount while running and while paused', async () => {
    const { controller, onValueChange, onComplete } = setup()
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(10000)
    controller.actions.add(-600000)
    await flush()
    expect(controller.getSnapshot().status).toBe('running')
    controller.actions.pause()
    await flush()
    onValueChange.mockClear()
    controller.actions.add(-600000)
    await flush()
    expect(controller.getSnapshot().status).toBe('paused')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('ticks on animation frames under 50 ms', async () => {
    const { controller } = setup({ interval: 16 })
    controller.actions.start()
    await flush()
    vi.advanceTimersByTime(48)
    expect(controller.getSnapshot().formatted).toMatch(/^4:59\.9\d$/)
    expect(vi.getTimerCount()).toBe(2)
  })

  it('warns once when now does not advance', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { controller, params } = setup()
    controller.actions.start()
    await flush()
    params.now = () => START + 500
    vi.advanceTimersByTime(3000)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toContain('`now()`')
  })

  it('fires nothing after dispose', async () => {
    const { controller, onTick, onComplete } = setup({ duration: 2000 })
    controller.actions.start()
    await flush()
    controller.dispose()
    vi.advanceTimersByTime(5000)
    expect(onTick).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('starts once with autoStart across a remount', async () => {
    const { controller, onValueChange } = setup({ autoStart: true })
    await flush()
    controller.dispose()
    controller.mount(document.body)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
  })
})
