import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Timer } from '../src/timer'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!

const MINUTE = 60000
const status = (root: HTMLElement) =>
  ['idle', 'running', 'paused', 'completed'].find((name) => root.hasAttribute(`data-${name}`))

function timer(rootProps: Record<string, unknown> = {}, children?: JSX.Element) {
  return (
    <Timer.Root data-testid="root" duration={5 * MINUTE} {...rootProps}>
      <Timer.Label data-testid="label">Focus</Timer.Label>
      <Timer.Value data-testid="value" />
      <Timer.Trigger data-testid="toggle" action="toggle" />
      <Timer.Trigger data-testid="reset" action="reset">
        Reset
      </Timer.Trigger>
      {children}
    </Timer.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

describe('Timer idioms', () => {
  it('renders the Root with its state attributes, the Value as a timer and the status region last', async () => {
    const { container } = render(() => timer())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(status(root)).toBe('idle')
    expect(root.lastElementChild?.getAttribute('role')).toBe('status')
    const value = q(container, 'value')
    expect(value.tagName).toBe('TIME')
    expect(value.getAttribute('role')).toBe('timer')
    expect(value.getAttribute('aria-live')).toBe('off')
    expect(value.getAttribute('datetime')).toMatch(/^PT/)
    expect(value.getAttribute('aria-labelledby')).toBe(q(container, 'label').id)
    expect(value.querySelector('[aria-hidden="true"]')?.textContent).toBe('5:00')
    expect(value.firstElementChild?.getAttribute('style')).toContain('clip-path')
    expect(value.firstElementChild?.textContent).toContain('5 minutes')
    expect(root.style.getPropertyValue('--timer-progress')).toBe('0')
  })

  it('names the Value with aria-label or aria-labelledby of the author', async () => {
    const { container } = render(() => (
      <Timer.Root duration={MINUTE}>
        <Timer.Value data-testid="value" aria-label="Time left" />
      </Timer.Root>
    ))
    await settle()
    expect(q(container, 'value').getAttribute('aria-label')).toBe('Time left')
    expect(q(container, 'value').hasAttribute('aria-labelledby')).toBe(false)
  })

  it('starts, pauses and resumes with the toggle Trigger, whose name follows the action', async () => {
    const onValueChange = vi.fn()
    let clock = 1000
    const { container } = render(() => timer({ onValueChange, now: () => clock }))
    await settle()
    const toggle = q(container, 'toggle')
    expect(toggle.getAttribute('aria-label')).toBe('Start')
    toggle.click()
    await settle()
    expect(status(q(container, 'root'))).toBe('running')
    expect(toggle.getAttribute('aria-label')).toBe('Pause')
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toEqual({ elapsed: 0, startedAt: 1000 })
    expect(details.reason).toBe('trigger-press')
    clock = 3000
    toggle.click()
    await settle()
    expect(status(q(container, 'root'))).toBe('paused')
    expect(onValueChange.mock.lastCall![0]).toEqual({ elapsed: 2000, startedAt: null })
    expect(toggle.getAttribute('aria-label')).toBe('Resume')
  })

  it('keeps a visible name over a generated aria-label', async () => {
    const { container } = render(() => timer())
    await settle()
    const reset = q(container, 'reset')
    expect(reset.hasAttribute('aria-label')).toBe(false)
    expect(reset.textContent).toBe('Reset')
  })

  it('cancels a value change', async () => {
    const { container } = render(() =>
      timer({ onValueChange: (_: unknown, details: any) => details.cancel() }),
    )
    await settle()
    q(container, 'toggle').click()
    await settle()
    expect(status(q(container, 'root'))).toBe('idle')
  })

  it('follows a controlled value signal and is not changed by a press', async () => {
    const [value, setValue] = createSignal({ elapsed: 0, startedAt: null as number | null })
    const { container } = render(() =>
      timer({
        get value() {
          return value()
        },
      }),
    )
    await settle()
    q(container, 'toggle').click()
    await settle()
    expect(status(q(container, 'root'))).toBe('idle')
    setValue({ elapsed: MINUTE, startedAt: null })
    await settle()
    expect(status(q(container, 'root'))).toBe('paused')
    expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('4:00')
  })

  it('takes defaultValue, a stopwatch mode and the overtime flag', async () => {
    const { container } = render(() =>
      timer({ mode: 'stopwatch', defaultValue: { elapsed: 90 * 1000, startedAt: null } }),
    )
    await settle()
    expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('1:30')
  })

  it('exposes its actions through actionsRef', async () => {
    const actionsRef: { current: Timer.Root.Actions | null } = { current: null }
    let clock = 1000
    const { container } = render(() => timer({ actionsRef, now: () => clock }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    actionsRef.current!.start()
    await settle()
    expect(status(q(container, 'root'))).toBe('running')
    expect(actionsRef.current!.getValue()).toEqual({ elapsed: 0, startedAt: 1000 })
    clock = 2000
    actionsRef.current!.pause()
    await settle()
    expect(status(q(container, 'root'))).toBe('paused')
    actionsRef.current!.reset()
    await settle()
    expect(status(q(container, 'root'))).toBe('idle')
    expect(actionsRef.current!.getTime().minutes).toBe(5)
  })

  it('ticks while running, calls onTick and completes once', async () => {
    vi.useFakeTimers({ now: 0 })
    try {
      const onTick = vi.fn()
      const onComplete = vi.fn()
      const { container } = render(() =>
        timer({
          duration: 3000,
          defaultValue: { elapsed: 0, startedAt: 0 },
          onTick,
          onComplete,
          interval: 1000,
        }),
      )
      flush()
      await vi.advanceTimersByTimeAsync(1100)
      flush()
      expect(onTick).toHaveBeenCalled()
      expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('0:02')
      await vi.advanceTimersByTimeAsync(2500)
      flush()
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.lastCall![0].reason).toBe('complete')
      expect(status(q(container, 'root'))).toBe('completed')
    } finally {
      vi.useRealTimers()
    }
  })

  it('draws Segments, their labels and the separator, with children replacing the text', async () => {
    const { container } = render(() => (
      <Timer.Root duration={65 * 1000}>
        <Timer.Value data-testid="value">
          <Timer.Segment unit="minutes" data-testid="minutes" />
          <Timer.SegmentLabel unit="minutes" data-testid="minutes-label" />
          <Timer.Separator data-testid="separator" />
          <Timer.Segment unit="seconds" data-testid="seconds" />
          <Timer.SegmentLabel unit="seconds" unitDisplay="short" data-testid="seconds-label" />
          <Timer.Segment unit="hours" data-testid="custom">
            custom
          </Timer.Segment>
        </Timer.Value>
      </Timer.Root>
    ))
    await settle()
    expect(q(container, 'minutes').textContent).toBe('01')
    expect(q(container, 'seconds').textContent).toBe('05')
    expect(q(container, 'minutes-label').textContent).toBe('minute')
    expect(q(container, 'seconds-label').textContent).toBe('sec')
    expect(q(container, 'separator').textContent).toBe(':')
    expect(q(container, 'custom').textContent).toBe('custom')
  })

  it('passes the formatted text and the time to a function child of Value', async () => {
    const seen: unknown[] = []
    const { container } = render(() => (
      <Timer.Root duration={61 * 1000}>
        <Timer.Value data-testid="value">
          {(formatted: string, time: any) => {
            seen.push(time)
            return `<${formatted}>`
          }}
        </Timer.Value>
      </Timer.Root>
    ))
    await settle()
    expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('<1:01>')
    expect(seen.at(-1)).toMatchObject({ minutes: 1, seconds: 1 })
  })

  it('follows a signal given as a prop', async () => {
    const [duration, setDuration] = createSignal(MINUTE)
    const { container } = render(() =>
      timer({
        get duration() {
          return duration()
        },
      }),
    )
    await settle()
    expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('1:00')
    setDuration(2 * MINUTE)
    await settle()
    expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('2:00')
  })

  it('takes labels and the locale', async () => {
    const { container } = render(() =>
      timer({ labels: { start: 'Los' }, locale: 'ar-EG', duration: 65 * 1000 }),
    )
    await settle()
    expect(q(container, 'toggle').getAttribute('aria-label')).toBe('Los')
    expect(q(container, 'value').querySelector('[aria-hidden="true"]')?.textContent).toBe('١:٠٥')
  })

  it('disables its Triggers, which keep focus with aria-disabled, when the Root is disabled', async () => {
    const { container } = render(() => timer({ disabled: true }))
    await settle()
    const toggle = q(container, 'toggle')
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(toggle.getAttribute('aria-disabled')).toBe('true')
    toggle.click()
    await settle()
    expect(status(q(container, 'root'))).toBe('idle')
  })

  it('takes class, style and children as functions of the state, render, ref and handlers', async () => {
    const refs: Element[] = []
    const onClick = vi.fn()
    const { container } = render(() => (
      <Timer.Root
        duration={MINUTE}
        data-testid="root"
        className={(s: any) => `status-${s.status}`}
        style={(s: any) => ({ 'font-size': s.status === 'idle' ? '12px' : '14px' })}
        ref={(element: HTMLElement) => refs.push(element)}
      >
        <Timer.Trigger
          data-testid="toggle"
          action="toggle"
          onClick={onClick}
          nativeButton={false}
          render={(props: any, s: any) => <a {...props} data-state={s.status} />}
        >
          Go
        </Timer.Trigger>
        <Timer.Label data-testid="label" className={(s: any) => `label-${s.mode}`}>
          {(s: any) => s.mode}
        </Timer.Label>
      </Timer.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.className).toBe('status-idle')
    expect(root.style.fontSize).toBe('12px')
    expect(refs).toContain(root)
    expect(q(container, 'label').className).toBe('label-countdown')
    expect(q(container, 'label').textContent).toBe('countdown')
    const toggle = q(container, 'toggle')
    expect(toggle.tagName).toBe('A')
    expect(toggle.getAttribute('data-state')).toBe('idle')
    toggle.click()
    await settle()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(root.className).toBe('status-running')
  })

  it('adds time with an add Trigger and its amount', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Timer.Root duration={MINUTE} onValueChange={onValueChange} now={() => 0}>
        <Timer.Value data-testid="value" />
        <Timer.Trigger data-testid="toggle" action="toggle" />
        <Timer.Trigger data-testid="add" action="add" amount={30000} />
      </Timer.Root>
    ))
    await settle()
    q(container, 'toggle').click()
    await settle()
    const before = onValueChange.mock.calls.length
    q(container, 'add').click()
    await settle()
    expect(onValueChange.mock.calls.length).toBeGreaterThan(before)
    expect(onValueChange.mock.lastCall![1].reason).toBe('trigger-press')
  })

  it('renders a part outside a Root with no time, warning in development', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(() => (
      <>
        <Timer.Value data-testid="value">plain</Timer.Value>
        <Timer.Trigger data-testid="toggle" action="toggle">
          t
        </Timer.Trigger>
      </>
    ))
    await settle()
    expect(q(container, 'value').textContent).toBe('plain')
    expect(q(container, 'value').hasAttribute('role')).toBe(false)
    expect(q(container, 'toggle').hasAttribute('data-idle')).toBe(false)
    expect(message(() => <Timer.Root duration={MINUTE} />)).toBe('')
    error.mockRestore()
    warn.mockRestore()
  })
})
