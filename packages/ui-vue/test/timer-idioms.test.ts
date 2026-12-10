import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Timer } from '../src/timer'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.useRealTimers()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const timer = (props: Record<string, unknown> = {}, parts: VNode[] = []) =>
  h(Timer.Root, { 'data-testid': 'root', duration: 300000, ...props }, () => [
    h(Timer.Label, { 'data-testid': 'label' }, () => 'Focus time'),
    h(Timer.Value, { 'data-testid': 'value' }),
    h(Timer.Trigger, { 'data-testid': 'toggle', action: 'toggle' }),
    h(Timer.Trigger, { 'data-testid': 'reset', action: 'reset' }, () => 'Again'),
    ...parts,
  ])

describe('Timer: the idioms of the Timer before the primitive', () => {
  it('renders the Root with the status region last, the Value as a timer with a spoken and a drawn text', async () => {
    const container = mount(() => timer())
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('data-idle')).toBe(true)
    expect(root.hasAttribute('data-running')).toBe(false)
    const status = root.lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')

    const label = byId(container, 'label')
    expect(label.tagName).toBe('SPAN')
    expect(label.id).not.toBe('')
    const value = byId(container, 'value')
    expect(value.tagName).toBe('TIME')
    expect(value.getAttribute('role')).toBe('timer')
    expect(value.getAttribute('aria-live')).toBe('off')
    expect(value.getAttribute('aria-atomic')).toBe('true')
    expect(value.hasAttribute('datetime')).toBe(true)
    expect(value.getAttribute('aria-labelledby')).toBe(label.id)
    const [spoken, drawn] = Array.from(value.children) as HTMLElement[]
    expect(spoken.textContent).toContain('minute')
    expect(spoken.style.clipPath === 'inset(50%)' || spoken.style.clip !== '').toBe(true)
    expect(drawn.getAttribute('aria-hidden')).toBe('true')
    expect(drawn.textContent).toBe('5:00')
    expect(root.style.getPropertyValue('--timer-progress')).toBe('0')
  })

  it('calls the Value slot with the drawn text and the time, and replaces the drawn text only', async () => {
    const container = mount(() =>
      h(Timer.Root, { 'data-testid': 'root', duration: 300000, 'aria-label': 'x' }, () => [
        h(
          Timer.Value,
          { 'data-testid': 'value', 'aria-label': 'Focus' },
          {
            default: (slot: { formatted: string; time: { minutes: number } }) =>
              `${slot.formatted}|${slot.time.minutes}`,
          },
        ),
      ]),
    )
    await settle()
    const [spoken, drawn] = Array.from(byId(container, 'value').children) as HTMLElement[]
    expect(drawn.textContent).toBe('5:00|5')
    expect(spoken.textContent).toContain('minute')
    expect(byId(container, 'value').getAttribute('aria-label')).toBe('Focus')
  })

  it('draws Segments, Separators and SegmentLabels, with their slots replacing the text', async () => {
    const container = mount(() =>
      h(Timer.Root, { duration: 125000 }, () =>
        h(Timer.Value, { 'aria-label': 'Left' }, () => [
          h(Timer.Segment, { unit: 'minutes', 'data-testid': 'minutes' }),
          h(Timer.Separator, { 'data-testid': 'separator' }),
          h(Timer.Segment, { unit: 'seconds', 'data-testid': 'seconds' }),
          h(Timer.SegmentLabel, { unit: 'minutes', 'data-testid': 'long' }),
          h(Timer.SegmentLabel, { unit: 'seconds', unitDisplay: 'short', 'data-testid': 'short' }),
          h(Timer.Separator, { 'data-testid': 'custom' }, () => '-'),
          h(Timer.SegmentLabel, { unit: 'seconds', 'data-testid': 'slot' }, () => 'secs'),
        ]),
      ),
    )
    await settle()
    expect(byId(container, 'minutes').textContent).toBe('02')
    expect(byId(container, 'minutes').getAttribute('data-unit')).toBe('minutes')
    expect(byId(container, 'seconds').textContent).toBe('05')
    expect(byId(container, 'separator').textContent).toBe(':')
    expect(byId(container, 'long').textContent).toBe('minutes')
    expect(byId(container, 'short').textContent).toBe('sec')
    expect(byId(container, 'custom').textContent).toBe('-')
    expect(byId(container, 'slot').textContent).toBe('secs')
  })

  it('names a Trigger by its action unless it has text or a name of its own, and disables one that does not apply', async () => {
    const container = mount(() =>
      h(Timer.Root, { duration: 300000, labels: { start: 'Go' } }, () => [
        h(Timer.Trigger, { action: 'toggle', 'data-testid': 'toggle' }),
        h(Timer.Trigger, { action: 'toggle', 'data-testid': 'text' }, () => 'Begin'),
        h(Timer.Trigger, { action: 'toggle', 'data-testid': 'named', 'aria-label': 'Mine' }),
        h(Timer.Trigger, { action: 'pause', 'data-testid': 'pause' }),
        h(Timer.Trigger, { action: 'add', amount: 60000, 'data-testid': 'add' }),
        h(Timer.Trigger, { action: 'toggle', 'data-testid': 'icon' }, () =>
          h('svg', { 'aria-hidden': 'true' }, 'x'),
        ),
      ]),
    )
    await settle()
    const toggle = byId(container, 'toggle') as HTMLButtonElement
    expect(toggle.tagName).toBe('BUTTON')
    expect(toggle.type).toBe('button')
    expect(toggle.getAttribute('aria-label')).toBe('Go')
    expect(toggle.getAttribute('data-action')).toBe('toggle')
    expect(toggle.hasAttribute('aria-disabled')).toBe(false)
    expect(byId(container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'named').getAttribute('aria-label')).toBe('Mine')
    expect(byId(container, 'icon').getAttribute('aria-label')).toBe('Go')
    expect(byId(container, 'add').getAttribute('aria-label')).toBe('Add 1 minute')
    const pause = byId(container, 'pause') as HTMLButtonElement
    expect(pause.getAttribute('aria-disabled')).toBe('true')
    expect(pause.hasAttribute('data-disabled')).toBe(true)
    expect(pause.disabled).toBe(false)
  })

  it('starts and pauses from a Trigger, emits valueChange then update:value, and follows the status', async () => {
    let clock = 1000
    const onValueChange = vi.fn()
    const value = ref<unknown>({ elapsed: 0, startedAt: null })
    const container = mount(() =>
      timer({
        now: () => clock,
        value: value.value,
        onValueChange,
        'onUpdate:value': (next: unknown) => (value.value = next),
      }),
    )
    await settle()
    byId(container, 'toggle').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual({ elapsed: 0, startedAt: 1000 })
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(value.value).toEqual({ elapsed: 0, startedAt: 1000 })
    expect(byId(container, 'root').hasAttribute('data-running')).toBe(true)
    expect(byId(container, 'toggle').getAttribute('aria-label')).toBe('Pause')
    clock = 3000
    byId(container, 'toggle').click()
    await settle()
    expect(value.value).toEqual({ elapsed: 2000, startedAt: null })
    expect(byId(container, 'root').hasAttribute('data-paused')).toBe(true)
    expect(byId(container, 'toggle').getAttribute('aria-label')).toBe('Resume')
  })

  it('holds a controlled value the parent does not change, and follows one it does', async () => {
    const value = ref({ elapsed: 0, startedAt: null as number | null })
    const container = mount(() => timer({ now: () => 5000, value: value.value }))
    await settle()
    byId(container, 'toggle').click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-idle')).toBe(true)
    value.value = { elapsed: 60000, startedAt: null }
    await settle()
    expect(byId(container, 'root').hasAttribute('data-paused')).toBe(true)
    expect((byId(container, 'value').children[1] as HTMLElement).textContent).toBe('4:00')
  })

  it('exposes the actions through a { current } actionsRef', async () => {
    const actions = { current: null } as { current: null | Record<string, (...args: any[]) => any> }
    let clock = 1000
    const container = mount(() => timer({ actionsRef: actions, now: () => clock }))
    await settle()
    expect(Object.keys(actions.current!).toSorted()).toEqual(
      [
        'add',
        'getTime',
        'getValue',
        'pause',
        'reset',
        'restart',
        'resume',
        'start',
        'toggle',
      ].toSorted(),
    )
    actions.current!.start()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-running')).toBe(true)
    expect(actions.current!.getValue()).toEqual({ elapsed: 0, startedAt: 1000 })
    clock = 2000
    actions.current!.pause()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-paused')).toBe(true)
  })

  it('ticks and completes with the clock, calling tick and complete with their details', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    })
    const onTick = vi.fn()
    const onComplete = vi.fn()
    const container = mount(() =>
      timer({ duration: 3000, autoStart: true, onTick, onComplete, announce: [] }),
    )
    await settle()
    expect(byId(container, 'root').hasAttribute('data-running')).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)
    await settle()
    expect(onTick).toHaveBeenCalled()
    expect((byId(container, 'value').children[1] as HTMLElement).textContent).toBe('0:02')
    await vi.advanceTimersByTimeAsync(2100)
    await settle()
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0][0].reason).toBe('complete')
    expect(byId(container, 'root').hasAttribute('data-completed')).toBe(true)
  })

  it('ignores presses and writes data-disabled while the Root is disabled', async () => {
    const container = mount(() => timer({ disabled: true }))
    await settle()
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    const toggle = byId(container, 'toggle')
    expect(toggle.getAttribute('aria-disabled')).toBe('true')
    toggle.click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-idle')).toBe(true)
  })

  it('merges style, className and a render function, and exposes rootRef on the Trigger', async () => {
    const trigger = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const container = mount(() =>
      h(
        Timer.Root,
        {
          duration: 1000,
          style: { color: 'red' },
          className: (state: { status: string }) => `status-${state.status}`,
          'data-testid': 'root',
        },
        () => [
          h(Timer.Trigger, {
            ref: trigger,
            action: 'toggle',
            nativeButton: false,
            'data-testid': 'trigger',
            render: (props: Record<string, unknown>, state: { action: string }) =>
              h('a', { ...props, 'data-seen': state.action }, 'Go'),
          }),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.className).toBe('status-idle')
    expect(root.style.color).toBe('red')
    expect(root.style.getPropertyValue('--timer-progress')).toBe('0')
    expect(byId(container, 'trigger').tagName).toBe('A')
    expect(byId(container, 'trigger').getAttribute('data-seen')).toBe('toggle')
    expect(trigger.value!.rootRef.current).toBe(byId(container, 'trigger'))
  })

  it('renders a part outside a Root without state, disables its Trigger and warns once mounted', async () => {
    const container = mount(() =>
      h('div', [
        h(Timer.Value, { 'data-testid': 'value' }, () => 'free'),
        h(Timer.Trigger, { action: 'toggle', 'data-testid': 'trigger' }, () => 'Go'),
        h(Timer.Segment, { unit: 'minutes', 'data-testid': 'segment' }),
      ]),
    )
    await settle()
    expect(byId(container, 'value').textContent).toBe('free')
    expect(byId(container, 'value').hasAttribute('role')).toBe(false)
    const trigger = byId(container, 'trigger') as HTMLButtonElement
    expect(trigger.disabled || trigger.getAttribute('aria-disabled') === 'true').toBe(true)
    expect(byId(container, 'segment').textContent).toBe('')
    const warned = logs.flatMap((log) => log.mock.calls).join(' ')
    expect(warned).toContain('Timer')
    for (const log of logs) log.mockClear()
  })

  it('renders on the server and hydrates without a log', async () => {
    const render = () => h('div', [timer({ defaultValue: { elapsed: 60000, startedAt: null } })])
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="timer"')
    expect(html).toContain('role="status"')
    expect(html).toContain('4:00')
    expect(html).not.toContain('aria-labelledby')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'value').getAttribute('aria-labelledby')).toBe(
      byId(container, 'label').id,
    )
    byId(container, 'toggle').click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-running')).toBe(true)
  })
})
