import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Timer } from '../src/timer'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const START = Date.UTC(2026, 0, 1)

let warnSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'],
  })
  vi.setSystemTime(START)
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  vi.useRealTimers()
  reset()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return container
}

function Basic(props: Partial<Timer.Root.Props>) {
  return (
    <Timer.Root duration={300000} locale="en-US" {...props}>
      <Timer.Label>Time left to answer</Timer.Label>
      <Timer.Value />
      <Timer.Trigger action="toggle">
        <svg />
      </Timer.Trigger>
    </Timer.Root>
  )
}

describe('Timer (react-next)', () => {
  it('renders the Value, the Trigger name and the empty status region', async () => {
    const container = await render(<Basic />)
    const value = container.querySelector('time')!
    expect(value.getAttribute('role')).toBe('timer')
    expect(value.getAttribute('datetime')).toBe('PT5M')
    expect(value.getAttribute('aria-labelledby')).toBe(container.querySelector('span')!.id)
    expect(value.textContent).toBe('5 minutes5:00')
    const button = container.querySelector('button')!
    expect(button.getAttribute('aria-label')).toBe('Start')
    expect(container.firstElementChild!.lastElementChild!.getAttribute('role')).toBe('status')
  })

  it('counts down after a press and renames the toggle', async () => {
    const container = await render(<Basic />)
    const button = container.querySelector('button')!
    await act(async () => button.click())
    expect(button.getAttribute('aria-label')).toBe('Pause')
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(container.querySelector('[aria-hidden="true"]')!.textContent).toBe('4:59')
    expect(container.firstElementChild!.hasAttribute('data-running')).toBe(true)
  })

  it('completes and says it in the region', async () => {
    const onComplete = vi.fn()
    const container = await render(<Basic duration={2000} autoStart onComplete={onComplete} />)
    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[role="status"]')!.textContent).toBe('Time is up')
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe('Restart')
    expect(container.firstElementChild!.hasAttribute('data-completed')).toBe(true)
  })

  it('draws Segments and sets the progress variable', async () => {
    const container = await render(
      <Timer.Root duration={300000} defaultValue={{ elapsed: 150000, startedAt: null }}>
        <Timer.Value aria-label="Left">
          <Timer.Segment unit="minutes" />
          <Timer.Separator />
          <Timer.Segment unit="seconds" />
          <Timer.SegmentLabel unit="seconds" />
        </Timer.Value>
      </Timer.Root>,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.style.getPropertyValue('--timer-progress')).toBe('0.5')
    expect(container.querySelector('[aria-hidden="true"]')!.textContent).toBe('02:30seconds')
  })

  it('starts the replacement target when a paused activity returns', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    cleanup = () => {
      act(() => root.unmount())
      container.remove()
    }
    const show = (mode: 'visible' | 'hidden', seconds: number) =>
      act(async () =>
        root.render(
          <React.StrictMode>
            <React.Activity mode={mode}>
              <Timer.Root target={START + seconds * 1000}>
                <Timer.Value aria-label="Left" />
                <Timer.Trigger action="toggle">Toggle</Timer.Trigger>
              </Timer.Root>
            </React.Activity>
          </React.StrictMode>,
        ),
      )
    await show('visible', 10)
    await act(async () => container.querySelector('button')!.click())
    expect(container.firstElementChild!.hasAttribute('data-paused')).toBe(true)
    await show('hidden', 10)
    await show('visible', 30)
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(container.querySelector('time')!.getAttribute('datetime')).toBe('PT29S')
  })

  it('leaves a target countdown pending on the server', () => {
    const html = renderToString(
      <Timer.Root target={START + 60000}>
        <Timer.Value aria-label="Left" />
      </Timer.Root>,
    )
    expect(html).toContain('data-pending')
    expect(html).not.toContain('datetime')
  })

  it('hydrates a target countdown without a mismatch, then fills in', async () => {
    const element = (
      <Timer.Root target={START + 60000}>
        <Timer.Value aria-label="Left" />
      </Timer.Root>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.append(container)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot>
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(errors).not.toHaveBeenCalled()
    expect(container.querySelector('time')!.getAttribute('datetime')).toBe('PT1M')
    cleanup = () => {
      act(() => root.unmount())
      container.remove()
    }
  })

  it('warns about a part outside a Root, a Value with no name and target with duration', async () => {
    await render(
      <React.Fragment>
        <Timer.Segment unit="seconds" />
        <Timer.Root target={START + 1000} duration={1000}>
          <Timer.Value />
        </Timer.Root>
      </React.Fragment>,
    )
    await act(async () => {
      vi.advanceTimersByTime(0)
    })
    const messages = warnSpy.mock.calls.map((call) => String(call[0]))
    expect(messages.some((message) => message.includes('<Timer.Segment> must be placed'))).toBe(
      true,
    )
    expect(messages.some((message) => message.includes('no accessible name'))).toBe(true)
    expect(messages.some((message) => message.includes('`duration` is ignored'))).toBe(true)
  })
})
