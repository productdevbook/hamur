import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TimerAuditFixture from './fixtures/TimerAuditFixture.svelte'
import TimerBindFixture from './fixtures/TimerBindFixture.svelte'
import TimerOutsideFixture from './fixtures/TimerOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: Record<string, any> | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

const NOW = Date.UTC(2026, 10, 10, 12, 0, 0)
const now = () => NOW

async function render(props: Record<string, any> = {}, fixture: any = TimerAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(fixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container,
    get,
    root: () => get('root')!,
    value: () => get('value')!,
    trigger: () => get('trigger')!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id)!.click()
      await settle()
    },
  }
}

const countdown = { duration: 300000, now }

describe('Timer: structure', () => {
  it('renders the Root, the Value and the status region', async () => {
    const view = await render({ root: countdown })
    expect(view.root().tagName).toBe('DIV')
    expect(view.value().tagName).toBe('TIME')
    expect(view.value().getAttribute('role')).toBe('timer')
    expect(view.value().getAttribute('aria-live')).toBe('off')
    expect(view.value().getAttribute('aria-atomic')).toBe('true')
    expect(view.value().getAttribute('datetime')).toBe('PT5M')
    const [spoken, drawn] = [...view.value().children] as HTMLElement[]
    expect(spoken.textContent).toBe('5 minutes')
    expect(spoken.style.position).toBe('fixed')
    expect(drawn.textContent).toBe('5:00')
    expect(drawn.getAttribute('aria-hidden')).toBe('true')
    const status = view.root().lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')
  })

  it('names the Value with the Label and writes the status attributes', async () => {
    const view = await render({ root: countdown })
    const label = view.get('label')!
    expect(label.tagName).toBe('SPAN')
    expect(label.id).not.toBe('')
    expect(view.value().getAttribute('aria-labelledby')).toBe(label.id)
    for (const element of [view.root(), label, view.value(), view.trigger()]) {
      expect(element.hasAttribute('data-idle')).toBe(true)
      expect(element.hasAttribute('data-running')).toBe(false)
    }
    expect(view.root().style.getPropertyValue('--timer-progress')).toBe('0')
  })

  it('keeps the author id on the Label and points the Value at it', async () => {
    const view = await render({ root: countdown, labelProps: { id: 'mine' } })
    expect(view.get('label')!.id).toBe('mine')
    expect(view.value().getAttribute('aria-labelledby')).toBe('mine')
  })

  it('does not write aria-labelledby without a Label and keeps an author name', async () => {
    const view = await render({
      root: countdown,
      label: false,
      value: { 'aria-label': 'Elapsed' },
    })
    expect(view.value().hasAttribute('aria-labelledby')).toBe(false)
    expect(view.value().getAttribute('aria-label')).toBe('Elapsed')
  })

  it('warns once, after a tick, that the Value has no name', async () => {
    const view = await render({ root: countdown, label: false })
    expect(view.value().hasAttribute('aria-label')).toBe(false)
    const warned = errors.splice(0).flat().join(' ')
    expect(warned).toContain('the Value has no accessible name')
  })

  it('draws the Segments, the Separator and the SegmentLabels', async () => {
    const view = await render({ root: countdown, segments: true })
    expect(view.get('segment-minutes')!.textContent).toBe('05')
    expect(view.get('segment-seconds')!.textContent).toBe('00')
    expect(view.get('separator')!.textContent).toBe(':')
    expect(view.get('segment-label-minutes')!.textContent).toBe('minutes')
    expect(view.get('segment-label-seconds')!.textContent).toBe('sec')
    expect(view.get('segment-minutes')!.getAttribute('data-unit')).toBe('minutes')
    expect(view.get('segment-minutes')!.tagName).toBe('SPAN')
  })

  it('gives the Value children snippet the drawn text and the time', async () => {
    const view = await render({ root: countdown, valueSnippet: true })
    const drawn = view.get('drawn')!
    expect(drawn.textContent).toBe('5:00!')
    expect(drawn.getAttribute('data-total')).toBe('300000')
    expect(view.value().firstElementChild!.textContent).toBe('5 minutes')
  })
})

describe('Timer: options and actions', () => {
  it('shows a controlled value and follows its change', async () => {
    const view = await render({
      root: { ...countdown, value: { elapsed: 60000, startedAt: null } },
    })
    expect(view.value().lastElementChild!.textContent).toBe('4:00')
    expect(view.root().style.getPropertyValue('--timer-progress')).toBe('0.2')
    await view.update({ root: { ...countdown, value: { elapsed: 120000, startedAt: null } } })
    expect(view.value().lastElementChild!.textContent).toBe('3:00')
  })

  it('starts from defaultValue', async () => {
    const view = await render({
      root: { ...countdown, defaultValue: { elapsed: 240000, startedAt: null } },
    })
    expect(view.value().lastElementChild!.textContent).toBe('1:00')
  })

  it('counts up in stopwatch mode', async () => {
    const view = await render({ root: { mode: 'stopwatch', now } })
    expect(view.value().lastElementChild!.textContent).toBe('0:00')
    expect(view.root().style.getPropertyValue('--timer-progress')).toBe('')
  })

  it('presses the toggle: starts the run and reports the change', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { ...countdown, onValueChange } })
    expect(view.trigger().getAttribute('aria-label')).toBe(null)
    await view.click('trigger')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ elapsed: 0, startedAt: NOW })
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(view.root().hasAttribute('data-running')).toBe(true)
    expect(view.root().hasAttribute('data-idle')).toBe(false)
    expect(view.trigger().hasAttribute('data-running')).toBe(true)
  })

  it('refuses a value change that onValueChange cancels', async () => {
    const view = await render({
      root: { ...countdown, onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('trigger')
    expect(view.root().hasAttribute('data-idle')).toBe(true)
  })

  it('starts after mount with autoStart', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { ...countdown, autoStart: true, onValueChange } })
    expect(view.root().hasAttribute('data-running')).toBe(true)
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
  })

  it('shows the controlled value the parent writes back', async () => {
    const view = await render({ now }, TimerBindFixture)
    expect(view.value().lastElementChild!.textContent).toBe('0:00')
    await view.click('trigger')
    expect(view.value().hasAttribute('data-running')).toBe(true)
  })

  it('sets actionsRef.current with the actions once mounted', async () => {
    const actionsRef = new ActionsRef()
    const view = await render({ root: { ...countdown, actionsRef } })
    expect(Object.keys(actionsRef.current!)).toHaveLength(9)
    expect(Object.keys(actionsRef.current!)).toEqual(
      expect.arrayContaining([
        'add',
        'getTime',
        'getValue',
        'pause',
        'reset',
        'restart',
        'resume',
        'start',
        'toggle',
      ]),
    )
    actionsRef.current!.start()
    await settle()
    expect(view.root().hasAttribute('data-running')).toBe(true)
    expect(actionsRef.current!.getValue()).toEqual({ elapsed: 0, startedAt: NOW })
  })

  it('disables the Triggers with the Root and writes the disabled attributes', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { ...countdown, disabled: true, onValueChange } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.trigger().getAttribute('aria-disabled')).toBe('true')
    expect(view.trigger().hasAttribute('data-disabled')).toBe(true)
    await view.click('trigger')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('disables a Trigger whose action does not apply and keeps it focusable', async () => {
    const view = await render({ root: countdown })
    expect(view.get('reset')!.getAttribute('aria-disabled')).toBe('true')
    expect(view.get('reset')!.hasAttribute('disabled')).toBe(false)
    expect(view.get('reset')!.tabIndex).toBe(0)
  })

  it('names a Trigger without text from the labels and the action', async () => {
    const view = await render({
      root: { ...countdown, labels: { start: 'Go' } },
      triggerText: '',
    })
    expect(view.trigger().getAttribute('aria-label')).toBe('Go')
    expect(view.get('reset')!.getAttribute('aria-label')).toBe('Reset timer')
    expect(view.get('add')!.getAttribute('aria-label')).toBe('Add 30 seconds')
  })

  it('keeps an author aria-label on a Trigger with text', async () => {
    const view = await render({ root: countdown, trigger: { 'aria-label': 'Begin' } })
    expect(view.trigger().getAttribute('aria-label')).toBe('Begin')
  })

  it('warns in development when a non-button element is rendered as a native button', async () => {
    const view = await render({ root: countdown, divTrigger: true })
    expect(view.trigger().tagName).toBe('DIV')
    expect(
      errors
        .splice(0)
        .map((entry) => String(entry[0]))
        .join(' '),
    ).toContain('nativeButton')
  })

  it('renders a non-button element without the warning with nativeButton false', async () => {
    const view = await render({
      root: countdown,
      divTrigger: true,
      trigger: { nativeButton: false },
    })
    expect(view.trigger().getAttribute('aria-disabled')).toBe(null)
    expect(view.trigger().getAttribute('role')).toBe('button')
  })

  it('formats with the locale', async () => {
    const view = await render({ root: { ...countdown, locale: 'de' }, segments: true })
    expect(view.get('segment-label-minutes')!.textContent).toBe('Minuten')
  })
})

describe('Timer: outside a Root', () => {
  it('renders the parts without time, disables the Trigger and warns', async () => {
    const view = await render({}, TimerOutsideFixture)
    expect(view.get('value')!.hasAttribute('role')).toBe(false)
    expect(view.get('value')!.textContent).toBe('')
    expect(view.get('segment')!.textContent).toBe('')
    expect(view.get('separator')!.textContent).toBe('')
    expect(view.get('trigger')!.getAttribute('aria-disabled')).toBe('true')
    expect(view.get('trigger')!.hasAttribute('data-idle')).toBe(false)
    const warned = errors.splice(0).map((entry) => String(entry[0]))
    for (const part of ['Label', 'Value', 'Segment', 'SegmentLabel', 'Separator', 'Trigger']) {
      expect(
        warned.some((message) => message.includes(`<Timer.${part}> must be placed within`)),
      ).toBe(true)
    }
  })
})

describe('Timer: Svelte idioms', () => {
  it('binds ref on the Root, the Label, the Value and a Trigger', async () => {
    const refs: Record<string, any> = {}
    const view = await render({
      root: countdown,
      record: (name: string, value: unknown) => (refs[name] = value),
    })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.label).toBe(view.get('label'))
    expect(refs.refs.value).toBe(view.value())
    expect(refs.refs.trigger).toBe(view.trigger())
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        ...countdown,
        class: (state: { status: string }) => `is-${state.status}`,
        style: (state: { mode: string }) => `--m: ${state.mode}`,
      },
      trigger: { class: 'plain', style: { color: 'red' } },
    })
    expect(view.root().className).toBe('is-idle')
    expect(view.root().style.getPropertyValue('--m')).toBe('countdown')
    expect(view.trigger().className).toBe('plain')
    expect(view.trigger().style.color).toBe('red')
    await view.click('trigger')
    expect(view.root().className).toBe('is-running')
  })

  it('renders the Value and a Trigger through render snippets with props and state', async () => {
    const view = await render({ root: countdown, renderValue: true, renderTrigger: true })
    expect(view.value().getAttribute('data-rendered-status')).toBe('idle')
    expect(view.value().getAttribute('role')).toBe('timer')
    expect(view.value().lastElementChild!.textContent).toBe('5:00')
    expect(view.trigger().getAttribute('data-rendered-action')).toBe('toggle')
    expect(view.trigger().getAttribute('data-rendered-disabled')).toBe('false')
    expect(view.trigger().textContent).toBe('toggle')
    await view.click('trigger')
    expect(view.value().getAttribute('data-rendered-status')).toBe('running')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { ...countdown, id: 'timer', 'aria-label': 'Pomodoro', 'data-x': '1' },
      trigger: { title: 'go', onclick },
    })
    expect(view.root().id).toBe('timer')
    expect(view.root().getAttribute('aria-label')).toBe('Pomodoro')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.trigger().title).toBe('go')
    await view.click('trigger')
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(view.root().hasAttribute('data-running')).toBe(true)
  })

  it('runs an attachment on a Trigger', async () => {
    const attached: HTMLElement[] = []
    const view = await render({
      root: countdown,
      attachTrigger: (node: HTMLElement) => void attached.push(node),
    })
    expect(attached).toEqual([view.trigger()])
  })
})
