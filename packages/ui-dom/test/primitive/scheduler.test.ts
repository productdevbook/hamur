// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const EVENTS = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:00', end: '2026-11-10T09:30' },
]

describe('schedulerPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let scheduler: typeof import('../../src/scheduler-primitive')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    scheduler = await import('../../src/scheduler-primitive')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const render = (
    instance: unknown,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }

  /** A week from 08:00 to 11:00 around Tuesday 2026-11-10, with its Root and Grid rendered. */
  const week = (options: Record<string, unknown> = {}) => {
    const all = {
      today: '2026-11-10',
      now: '2026-11-10T09:10',
      defaultDate: '2026-11-10',
      minTime: '08:00',
      maxTime: '11:00',
      events: EVENTS,
      ...options,
    }
    const instance = k.kernel.createInstance(scheduler.schedulerPrimitive, {
      host: k.testHost.host(),
      options: all,
    })
    const root = render(instance, 'root', 'div').element
    const grid = render(instance, 'grid', 'div', {}, root).element
    return { instance, root, grid, all }
  }

  it('names the Root and the Grid by the Heading and sizes the grid with CSS variables', async () => {
    const { instance, root, grid } = week()
    render(instance, 'heading', 'h2', { id: 'title' }, root)
    await flush()
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-labelledby')).toBe('title')
    expect(root.getAttribute('data-view')).toBe('week')
    expect(root.getAttribute('style')).toContain('--scheduler-day-count: 7;')
    expect(root.getAttribute('style')).toContain('--scheduler-slot-count: 6;')
    expect(grid.getAttribute('role')).toBe('grid')
    expect(grid.getAttribute('aria-labelledby')).toBe('title')
    expect(
      scheduler.schedulerHeadingText(scheduler.schedulerModelOf(instance.state, instance.options)),
    ).toBe('November 8 – 14, 2026')
  })

  it('moves the range with the PrevButton and names it by where it goes', async () => {
    const onDateChange = vi.fn()
    const { instance, root } = week({ onDateChange })
    const prev = render(instance, 'prevButton', 'button', {}, root).element as HTMLButtonElement
    await flush()
    expect(prev.getAttribute('aria-label')).toBe('Previous week')
    prev.click()
    expect(onDateChange.mock.calls[0][0]).toBe('2026-11-03')
    expect(onDateChange.mock.calls[0][1].reason).toBe('previous-press')
    const today = render(instance, 'todayButton', 'button', {}, root).element
    await flush()
    expect(today.getAttribute('aria-label')).toBe('Today')
    today.textContent = 'Go to today'
    await flush()
    expect(today.hasAttribute('aria-label')).toBe(false)
  })

  it('puts the tab stop on a slot and moves it with the arrow keys', async () => {
    const { instance, grid } = week()
    const nine = render(instance, 'slot', 'div', { key: 'a', start: '2026-11-10T09:00' }, grid)
      .element as HTMLElement
    const next = render(instance, 'slot', 'div', { key: 'b', start: '2026-11-11T09:00' }, grid)
      .element as HTMLElement
    await flush()
    expect(nine.getAttribute('role')).toBe('gridcell')
    expect(nine.getAttribute('tabindex')).toBe('0')
    expect(next.getAttribute('tabindex')).toBe('-1')
    nine.focus()
    nine.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(next.getAttribute('tabindex')).toBe('0')
    expect(next.hasAttribute('data-highlighted')).toBe(true)
  })

  it('names an Event and its handles, which follow its disabled prop', async () => {
    const { instance, grid } = week({ idPrefix: 'cal' })
    const model = scheduler.schedulerModelOf(instance.state, instance.options)
    const segment = scheduler.schedulerGridOf(instance.state, instance.options).rows[2].slots[2]
      .events[0]
    expect(model.view).toBe('week')
    const event = render(
      instance,
      'event',
      'div',
      { key: 'e', event: EVENTS[0], segment, disabled: true },
      grid,
    ).element
    const move = render(
      instance,
      'moveHandle',
      'button',
      { key: 'm', event: EVENTS[0], segment, id: 'move' },
      grid,
    ).element
    await flush()
    expect(event.id).toBe('cal-event-standup-2026-11-10')
    expect(event.getAttribute('aria-disabled')).toBe('true')
    expect(move.getAttribute('aria-labelledby')).toBe('move cal-event-standup-2026-11-10')
    expect(move.getAttribute('aria-disabled')).toBe('true')
    expect(move.getAttribute('aria-pressed')).toBe('false')
  })

  it('renders Empty only while the agenda has no events', async () => {
    vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
    const { instance, all } = week({ view: 'agenda', events: [] })
    const empty = render(instance, 'empty', 'div').element
    await flush()
    expect(empty.isConnected).toBe(true)
    instance.update({ ...all, events: EVENTS } as never)
    await flush()
    expect(empty.isConnected).toBe(false)
  })
})
