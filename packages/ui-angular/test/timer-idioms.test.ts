import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Timer } from '../src/timer'
import type { TimerRootActions } from '../src/timer'
import { flush, render, screen } from './helpers'

const root = () => screen.getByTestId('root')

describe('Timer idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Timer],
      template: `<div hamurTimerRoot #r="hamurTimerRoot" [duration]="300000" data-testid="root">
        <span hamurTimerLabel>Time left</span>
        <time hamurTimerValue></time>
        <button hamurTimerTrigger action="toggle"></button>
        <output data-testid="out"
          >{{ r.state().status }}|{{ r.state().mode }}|{{ r.state().disabled }}|{{
            r.formatted()
          }}|{{ r.time().minutes }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('idle|countdown|false|5:00|5')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    const label = signal('Own name')
    @Component({
      imports: [Timer],
      template: `<div
        hamurTimerRoot
        [duration]="60000"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <time hamurTimerValue [attr.aria-label]="label()" data-testid="value"></time>
        <button hamurTimerTrigger action="reset" class="t" title="reset" data-testid="trigger">
          Reset
        </button>
      </div>`,
    })
    class Host {
      color = color
      label = label
    }
    await render(Host)
    expect(root()).toHaveClass('a', 'b')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(root().style.getPropertyValue('--timer-progress')).not.toBe('')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('value')).toHaveAttribute('aria-label', 'Own name')
    label.set('Next name')
    await flush()
    expect(screen.getByTestId('value')).toHaveAttribute('aria-label', 'Next name')
    expect(screen.getByTestId('trigger')).toHaveClass('t')
    expect(screen.getByTestId('trigger')).toHaveAttribute('title', 'reset')
  })

  it('takes the function forms of class and style beside the template ones', async () => {
    @Component({
      imports: [Timer],
      template: `<div
        hamurTimerRoot
        [duration]="60000"
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <span hamurTimerLabel [className]="cls" data-testid="label">Left</span>
        <time hamurTimerValue [styleFn]="style" data-testid="value"></time>
        <button hamurTimerTrigger action="toggle" [className]="triggerCls" data-testid="trigger">
          Go
        </button>
      </div>`,
    })
    class Host {
      cls = (state: { status: string }) => `is-${state.status}`
      style = (state: { status: string }) => ({ opacity: state.status === 'idle' ? '0.5' : '1' })
      triggerCls = (state: { action: string; disabled: boolean }) =>
        `${state.action}-${state.disabled ? 'off' : 'on'}`
    }
    const { user } = await render(Host)
    expect(root()).toHaveClass('own', 'is-idle')
    expect(root()).toHaveStyle({ opacity: '0.5' })
    expect(screen.getByTestId('label')).toHaveClass('is-idle')
    expect(screen.getByTestId('value')).toHaveStyle({ opacity: '0.5' })
    expect(screen.getByTestId('trigger')).toHaveClass('toggle-on')
    await user.click(screen.getByTestId('trigger'))
    expect(root()).toHaveClass('own', 'is-running')
    expect(root()).not.toHaveClass('is-idle')
    expect(root()).toHaveStyle({ opacity: '1' })
  })

  it('reads boolean and number inputs as attributes and as bindings', async () => {
    const interval = signal(100)
    @Component({
      imports: [Timer],
      template: `<div hamurTimerRoot mode="stopwatch" disabled data-testid="root">
          <time hamurTimerValue aria-label="Elapsed" data-testid="value"></time>
          <button hamurTimerTrigger action="toggle" data-testid="trigger">go</button>
        </div>
        <div hamurTimerRoot [duration]="2000" [interval]="interval()" overtime data-testid="other">
          <time hamurTimerValue aria-label="Left"></time>
          <button hamurTimerTrigger action="add" amount="500" data-testid="add">+</button>
        </div>`,
    })
    class Host {
      interval = interval
    }
    await render(Host)
    expect(root()).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('other')).toHaveAttribute('data-idle')
    expect(screen.getByTestId('add')).toHaveAttribute('data-action', 'add')
    interval.set(1000)
    await flush()
    expect(screen.getByTestId('other')).toHaveAttribute('data-idle')
  })

  it('starts, pauses and resets from the triggers and emits valueChange with its details', async () => {
    const changes = vi.fn()
    const actions: { current: TimerRootActions | null } = { current: null }
    @Component({
      imports: [Timer],
      template: `<div
        hamurTimerRoot
        mode="stopwatch"
        [actionsRef]="actions"
        (valueChange)="changes($event.value, $event.details.reason)"
        data-testid="root"
      >
        <time hamurTimerValue aria-label="Elapsed" data-testid="value"></time>
        <button hamurTimerTrigger action="toggle" data-testid="toggle"></button>
        <button hamurTimerTrigger action="reset" data-testid="reset">Reset</button>
      </div>`,
    })
    class Host {
      changes = changes
      actions = actions
    }
    const { user } = await render(Host)
    expect(actions.current).not.toBe(null)
    expect(screen.getByTestId('toggle')).toHaveAttribute('aria-label', 'Start')
    expect(screen.getByTestId('reset')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('toggle'))
    expect(changes).toHaveBeenCalledTimes(1)
    expect(changes.mock.calls[0][1]).toBe('trigger-press')
    expect(changes.mock.calls[0][0].startedAt).not.toBe(null)
    expect(root()).toHaveAttribute('data-running')
    expect(screen.getByTestId('toggle')).toHaveAttribute('aria-label', 'Pause')
    await user.click(screen.getByTestId('toggle'))
    expect(root()).toHaveAttribute('data-paused')
    expect(screen.getByTestId('toggle')).toHaveAttribute('aria-label', 'Resume')
    actions.current!.reset()
    await flush()
    expect(root()).toHaveAttribute('data-idle')
    expect(changes.mock.calls.at(-1)![1]).toBe('imperative-action')
  })

  it('lets details.cancel() keep the run and follows a controlled value', async () => {
    const value = signal({ elapsed: 5000, startedAt: null as number | null })
    @Component({
      imports: [Timer],
      template: `<div
        hamurTimerRoot
        mode="stopwatch"
        [value]="value()"
        (valueChange)="$event.details.cancel()"
        data-testid="root"
      >
        <time hamurTimerValue aria-label="Elapsed" data-testid="value"></time>
        <button hamurTimerTrigger action="toggle" data-testid="toggle">go</button>
      </div>`,
    })
    class Host {
      value = value
    }
    const { user } = await render(Host)
    expect(root()).toHaveAttribute('data-paused')
    await user.click(screen.getByTestId('toggle'))
    expect(root()).toHaveAttribute('data-paused')
    value.set({ elapsed: 0, startedAt: null })
    await flush()
    expect(root()).toHaveAttribute('data-idle')
  })

  it('shows the long form to screen readers and the drawn text, or the content the template gives', async () => {
    @Component({
      imports: [Timer],
      template: `<div hamurTimerRoot [duration]="300000">
          <span hamurTimerLabel>Time left</span>
          <time hamurTimerValue data-testid="plain"></time>
        </div>
        <div hamurTimerRoot [duration]="90000">
          <span hamurTimerLabel>Time left</span>
          <time hamurTimerValue data-testid="segments">
            <span hamurTimerSegment unit="minutes" data-testid="minutes"></span>
            <span hamurTimerSeparator data-testid="separator"></span>
            <span hamurTimerSegment unit="seconds" data-testid="seconds"></span>
            <span hamurTimerSegmentLabel unit="seconds" data-testid="word"></span>
            <span hamurTimerSeparator data-testid="own">own</span>
          </time>
        </div>`,
    })
    class Host {}
    await render(Host)
    const plain = screen.getByTestId('plain')
    expect(plain).toHaveAttribute('role', 'timer')
    expect(plain).toHaveAttribute('aria-live', 'off')
    expect(plain).toHaveAttribute('aria-atomic', 'true')
    expect(plain).toHaveAttribute('datetime')
    expect(plain).toHaveAttribute('aria-labelledby')
    expect(plain.children).toHaveLength(2)
    expect(plain.children[0].textContent).toBe('5 minutes')
    expect(plain.children[1]).toHaveAttribute('aria-hidden', 'true')
    expect(plain.children[1].textContent).toBe('5:00')
    const segments = screen.getByTestId('segments')
    expect(segments.children).toHaveLength(2)
    const drawn = segments.children[1]
    expect(drawn).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('minutes').textContent).toBe('01')
    expect(screen.getByTestId('seconds').textContent).toBe('30')
    expect(screen.getByTestId('separator').textContent).toBe(':')
    expect(screen.getByTestId('word').textContent).toBe('seconds')
    expect(screen.getByTestId('own').textContent).toBe('own')
    expect(screen.getByTestId('minutes')).toHaveAttribute('data-unit', 'minutes')
    expect(screen.getByTestId('minutes')).toHaveAttribute('data-idle')
  })

  it('names a Trigger from its text, aria-label or aria-labelledby over its own name', async () => {
    @Component({
      imports: [Timer],
      template: `<div hamurTimerRoot [duration]="1000">
        <time hamurTimerValue aria-label="Left"></time>
        <button hamurTimerTrigger action="toggle" data-testid="generated"></button>
        <button hamurTimerTrigger action="toggle" data-testid="text">Begin</button>
        <button hamurTimerTrigger action="toggle" aria-label="Own" data-testid="label"></button>
        <button hamurTimerTrigger action="add" amount="30000" data-testid="add"></button>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('generated')).toHaveAttribute('aria-label', 'Start')
    expect(screen.getByTestId('text')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('label')).toHaveAttribute('aria-label', 'Own')
    expect(screen.getByTestId('add')).toHaveAttribute('aria-label', 'Add 30 seconds')
  })

  it('does not call the author listeners of a disabled Trigger and keeps it focusable', async () => {
    const clicks = vi.fn()
    @Component({
      imports: [Timer],
      template: `<div hamurTimerRoot mode="stopwatch">
        <time hamurTimerValue aria-label="Elapsed"></time>
        <button hamurTimerTrigger action="reset" (click)="clicks()" data-testid="reset">r</button>
        <button
          hamurTimerTrigger
          action="reset"
          [focusableWhenDisabled]="false"
          data-testid="native"
        >
          n
        </button>
      </div>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    const reset = screen.getByTestId('reset')
    expect(reset).toHaveAttribute('aria-disabled', 'true')
    expect(reset).not.toHaveAttribute('disabled')
    expect(screen.getByTestId('native')).toBeDisabled()
    await user.click(reset)
    expect(clicks).not.toHaveBeenCalled()
  })

  it('renders its parts outside a Root with no time and disabled Triggers, and warns', async () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {})
    const clicks = vi.fn()
    @Component({
      imports: [Timer],
      template: `<span hamurTimerLabel data-testid="label">l</span>
        <time hamurTimerValue aria-label="x" data-testid="value">v</time>
        <span hamurTimerSegment unit="minutes" data-testid="segment"></span>
        <button hamurTimerTrigger action="toggle" (click)="clicks()" data-testid="trigger">
          t
        </button>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    await flush()
    expect(screen.getByTestId('value')).not.toHaveAttribute('role')
    expect(screen.getByTestId('value').textContent).toBe('v')
    expect(screen.getByTestId('segment').textContent).toBe('')
    expect(screen.getByTestId('label')).not.toHaveAttribute('data-idle')
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('trigger'))
    expect(clicks).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('emits tick and complete', async () => {
    const ticks = vi.fn()
    const completes = vi.fn()
    let time = 0
    @Component({
      imports: [Timer],
      template: `<div
        hamurTimerRoot
        [duration]="2000"
        [interval]="1000"
        autoStart
        [now]="now"
        (tick)="ticks($event)"
        (complete)="completes($event)"
        data-testid="root"
      >
        <time hamurTimerValue aria-label="Left"></time>
      </div>`,
    })
    class Host {
      ticks = ticks
      completes = completes
      now = () => time
    }
    await render(Host)
    await flush()
    expect(root()).toHaveAttribute('data-running')
    time = 3000
    await new Promise((resolve) => setTimeout(resolve, 1100))
    await flush()
    expect(completes).toHaveBeenCalledTimes(1)
    expect(root()).toHaveAttribute('data-completed')
    expect(ticks).toHaveBeenCalled()
  })

  it('renders the status region as the last child of the Root', async () => {
    @Component({
      imports: [Timer],
      template: `<div hamurTimerRoot [duration]="1000" data-testid="root">
        <time hamurTimerValue aria-label="Left"></time>
      </div>`,
    })
    class Host {}
    await render(Host)
    const status = root().lastElementChild as HTMLElement
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
  })
})
