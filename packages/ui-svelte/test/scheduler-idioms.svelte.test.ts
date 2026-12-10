import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import SchedulerAuditFixture from './fixtures/SchedulerAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class Ref<T> {
  current: T | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.querySelector<T>(`[data-testid="${id}"]`)!

const SLOT = 'slot-2026-11-10T09:00'
const NEXT_SLOT = 'slot-2026-11-10T09:30'

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(SchedulerAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  return {
    container,
    seen,
    get,
    root: () => get('root'),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(element: HTMLElement) {
      element.focus()
      element.dispatchEvent(
        new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }),
      )
      element.click()
      await settle()
    },
    async key(element: Element, key: string, init: KeyboardEventInit = {}) {
      ;(element as HTMLElement).focus()
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      await settle()
      return event
    },
  }
}

describe('Scheduler: structure', () => {
  it('renders a named group with the heading, the status region and the CSS variables', async () => {
    const view = await render()
    const root = view.root()
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('data-view')).toBe('day')
    const heading = get('heading')
    expect(heading.tagName).toBe('H2')
    expect(heading.getAttribute('aria-live')).toBe('polite')
    expect(heading.textContent).toContain('November 10, 2026')
    expect(root.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(root.style.getPropertyValue('--scheduler-day-count')).toBe('1')
    expect(root.style.getPropertyValue('--scheduler-slot-count')).toBe('4')
    const status = root.lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('renders a grid named by the heading with rows, header cells, row headers and slots', async () => {
    await render()
    const grid = get('grid')
    expect(grid.getAttribute('role')).toBe('grid')
    expect(grid.getAttribute('aria-labelledby')).toBe(get('heading').id)
    expect(get('grid-header').getAttribute('role')).toBe('rowgroup')
    expect(get('grid-body').getAttribute('role')).toBe('rowgroup')
    expect(get('header-row').getAttribute('role')).toBe('row')
    const cell = get('header-2026-11-10')
    expect(cell.getAttribute('role')).toBe('columnheader')
    expect(cell.getAttribute('scope')).toBe('col')
    expect(cell.getAttribute('aria-current')).toBe('date')
    expect(cell.hasAttribute('data-today')).toBe(true)
    expect(cell.querySelector('time')!.getAttribute('datetime')).toBe('2026-11-10')
    expect(get('all-day-header').textContent).toBe('All day')
    expect(get('row-header-09:00').getAttribute('data-hour')).toBe('')
    expect(get('row-header-09:30').getAttribute('aria-hidden')).toBe('true')
    const slot = get(SLOT)
    expect(slot.getAttribute('role')).toBe('gridcell')
    expect(slot.hasAttribute('data-today')).toBe(true)
  })

  it('keeps one tab stop on the first slot and draws the event with its handles', async () => {
    await render()
    const stops = [...document.querySelectorAll('[role="gridcell"][tabindex="0"]')]
    expect(stops).toHaveLength(1)
    const event = get('event-standup')
    expect(event.getAttribute('role')).toBe('button')
    expect(event.getAttribute('aria-label')).toContain('Standup')
    expect(event.id).not.toBe('')
    expect(event.style.getPropertyValue('--scheduler-event-span')).not.toBe('')
    const move = get('move-standup')
    expect(move.tagName).toBe('BUTTON')
    expect(move.getAttribute('aria-pressed')).toBe('false')
    expect(move.getAttribute('aria-labelledby')).toContain(event.id)
    expect(get('resize-start-standup').getAttribute('data-edge')).toBe('start')
    expect(get('resize-end-standup').getAttribute('data-edge')).toBe('end')
  })

  it('draws the now indicator at the fraction of the slot', async () => {
    await render()
    const now = get('now')
    expect(now.getAttribute('aria-hidden')).toBe('true')
    expect(now.getAttribute('style')).toContain('--scheduler-now-offset')
  })

  it('names a heading-less grid by the author and writes the state attributes', async () => {
    const view = await render({
      grid: { 'aria-label': 'Mine' },
      root: { disabled: true, readOnly: true },
    })
    expect(get('grid').getAttribute('aria-label')).toBe('Mine')
    expect(get('grid').hasAttribute('aria-labelledby')).toBe(false)
    expect(view.root().getAttribute('aria-disabled')).toBe('true')
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.root().hasAttribute('data-read-only')).toBe(true)
    expect(get('grid').getAttribute('aria-readonly')).toBe('true')
  })
})

describe('Scheduler: navigation', () => {
  it('names the buttons by their text, or by the range they go to', async () => {
    await render({ prevChildren: '' })
    expect(get('prev').getAttribute('aria-label')).toBe('Previous day')
    expect(get('next').getAttribute('aria-label')).toBe('Next day')
    expect(get('today').hasAttribute('aria-label')).toBe(false)
    expect(get('today').textContent.trim()).toBe('Today')
  })

  it('drops the name of a button that has text once it is rendered', async () => {
    await render({ prevChildren: 'Back' })
    expect(get('prev').hasAttribute('aria-label')).toBe(false)
  })

  it('takes the aria-label and aria-labelledby of the author', async () => {
    await render({ prev: { 'aria-label': 'Earlier' }, next: { 'aria-labelledby': 'heading' } })
    expect(get('prev').getAttribute('aria-label')).toBe('Earlier')
    expect(get('next').getAttribute('aria-labelledby')).toBe('heading')
  })

  it('moves the range with the buttons and reports the date with the reason', async () => {
    const onDateChange = vi.fn()
    const view = await render({ root: { onDateChange } })
    await view.click(get('next'))
    expect(onDateChange.mock.calls[0][0]).toBe('2026-11-11')
    expect(onDateChange.mock.calls[0][1].reason).toBe('next-press')
    expect(get('heading').textContent).toContain('November 11, 2026')
    await view.click(get('prev'))
    expect(onDateChange.mock.calls[1][0]).toBe('2026-11-10')
    expect(onDateChange.mock.calls[1][1].reason).toBe('previous-press')
    await view.click(get('next'))
    await view.click(get('today'))
    expect(onDateChange.mock.calls.at(-1)![1].reason).toBe('today-press')
    expect(get('heading').textContent).toContain('November 10, 2026')
  })

  it('follows a controlled date and view until the app changes them', async () => {
    const onDateChange = vi.fn()
    const view = await render({
      root: { date: '2026-11-10', view: 'week', defaultView: undefined, onDateChange },
    })
    expect(view.root().getAttribute('data-view')).toBe('week')
    await view.click(get('next'))
    expect(onDateChange.mock.calls[0][0]).toBe('2026-11-17')
    expect(get('heading').textContent).toContain('November 8')
    await view.update({ root: { date: '2026-11-17', view: 'week', onDateChange } })
    expect(get('heading').textContent).toContain('November 15')
  })

  it('does not navigate while disabled, and keeps the buttons focusable', async () => {
    const onDateChange = vi.fn()
    const view = await render({ root: { disabled: true, onDateChange } })
    await view.click(get('next'))
    expect(onDateChange).not.toHaveBeenCalled()
    expect(get('next').getAttribute('aria-disabled')).toBe('true')
    expect(get('next').hasAttribute('disabled')).toBe(false)
  })
})

describe('Scheduler: interaction', () => {
  it('moves the tab stop with the arrow keys', async () => {
    const view = await render()
    await view.key(get(SLOT), 'ArrowDown')
    expect(get(NEXT_SLOT).getAttribute('tabindex')).toBe('0')
    expect(get(SLOT).getAttribute('tabindex')).toBe('-1')
    expect(get(NEXT_SLOT).hasAttribute('data-highlighted')).toBe(true)
  })

  it('selects a slot with Enter and reports the range with the keyboard reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.key(get(SLOT), 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({
      start: '2026-11-10T09:00',
      end: '2026-11-10T10:00',
    })
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(get(SLOT).getAttribute('aria-selected')).toBe('true')
    expect(get(SLOT).hasAttribute('data-selected')).toBe(true)
  })

  it('follows a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { value: { start: '2026-11-10T10:00', end: '2026-11-10T10:30' }, onValueChange },
    })
    expect(get('slot-2026-11-10T10:00').getAttribute('aria-selected')).toBe('true')
    await view.key(get(SLOT), 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(get(SLOT).getAttribute('aria-selected')).not.toBe('true')
  })

  it('does not select while read-only or disabled', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { disabled: true, onValueChange } })
    await view.key(get(SLOT), 'Enter')
    await view.click(get(NEXT_SLOT))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does not handle a key a part inside the grid prevented', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { onValueChange },
      slot: { onkeydown: (event: KeyboardEvent) => event.preventDefault() },
    })
    await view.key(get(SLOT), 'Enter')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('calls the onAction of an event with the keyboard reason', async () => {
    const onAction = vi.fn()
    const view = await render({ onAction })
    await view.key(get('event-standup'), 'Enter')
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].reason).toBe('keyboard')
  })

  it('grabs an event with Space and reports the move once with the keyboard reason', async () => {
    const onEventChange = vi.fn()
    const view = await render({ root: { onEventChange } })
    const move = get('move-standup')
    await view.key(move, ' ')
    expect(move.getAttribute('aria-pressed')).toBe('true')
    expect(view.root().hasAttribute('data-moving')).toBe(true)
    await view.key(move, 'ArrowDown')
    await view.key(move, 'Enter')
    expect(onEventChange).toHaveBeenCalledTimes(1)
    expect(onEventChange.mock.calls[0][0].id).toBe('standup')
    expect(onEventChange.mock.calls[0][0].start).toBe('2026-11-10T09:45')
    expect(onEventChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('cancels a grab with Escape without reporting a change', async () => {
    const onEventChange = vi.fn()
    const view = await render({ root: { onEventChange } })
    const move = get('move-standup')
    await view.key(move, ' ')
    await view.key(move, 'Escape')
    expect(move.getAttribute('aria-pressed')).toBe('false')
    expect(onEventChange).not.toHaveBeenCalled()
  })

  it('assigns actionsRef and changes the view and the date through it', async () => {
    const actionsRef = new Ref<any>()
    const onViewChange = vi.fn()
    const onEventChange = vi.fn()
    const view = await render({ root: { actionsRef, onViewChange, onEventChange } })
    expect(actionsRef.current).not.toBe(null)
    actionsRef.current.setView('week')
    await settle()
    expect(view.root().getAttribute('data-view')).toBe('week')
    expect(onViewChange.mock.calls[0][1].reason).toBe('imperative-action')
    actionsRef.current.moveEvent('review', '2026-11-11T10:00', '2026-11-11T11:00')
    await settle()
    expect(onEventChange.mock.calls[0][0].start).toBe('2026-11-11T10:00')
    actionsRef.current.focusEvent('review')
    await settle()
    expect(document.activeElement).toBe(get('event-review'))
  })
})

describe('Scheduler: month and agenda', () => {
  it('renders the month grid with a MoreButton for the hidden events', async () => {
    const view = await render({ variant: 'month' })
    expect(get('weekday-0').getAttribute('role')).toBe('columnheader')
    const more = get('more-2026-11-10')
    expect(more.tagName).toBe('BUTTON')
    expect(more.getAttribute('data-count')).toBe('1')
    expect(more.getAttribute('aria-label')).toContain('1')
    expect(view.root().getAttribute('data-view')).toBe('month')
  })

  it('holds the press of a MoreButton while the Root is disabled', async () => {
    const onclick = vi.fn()
    const view = await render({
      variant: 'month',
      root: { disabled: true },
      moreButton: { onclick },
    })
    await view.click(get('more-2026-11-10'))
    expect(onclick).not.toHaveBeenCalled()
    const enabled = await render({ variant: 'month', moreButton: { onclick } })
    await enabled.click(
      document.querySelectorAll<HTMLElement>('[data-testid="more-2026-11-10"]')[1]!,
    )
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('renders the agenda days named by their headings, the events as tab stops and Empty', async () => {
    const view = await render({ variant: 'agenda' })
    const day = get('agenda-day-2026-11-10')
    expect(day.getAttribute('role')).toBe('group')
    const heading = get('agenda-heading-2026-11-10')
    expect(heading.tagName).toBe('H3')
    expect(day.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(heading.querySelector('time')!.getAttribute('datetime')).toBe('2026-11-10')
    expect(get('event-standup').getAttribute('tabindex')).toBe('0')
    expect(get('agenda').getAttribute('data-view')).toBe('agenda')
    expect(get('empty')).toBe(null)
    await view.update({ events: [] })
    expect(get('empty').textContent).toBe('No events')
    expect(get('empty').getAttribute('data-view')).toBe('agenda')
  })

  it('names an agenda day by an AgendaHeading with an author id', async () => {
    await render({ variant: 'agenda', agendaHeading: { id: 'mine' } })
    expect(get('agenda-day-2026-11-10').getAttribute('aria-labelledby')).toBe('mine')
  })

  it('does not handle a key an event of the agenda prevented', async () => {
    const onDateChange = vi.fn()
    const view = await render({
      variant: 'agenda',
      root: { onDateChange },
      eventPart: { onkeydown: (event: KeyboardEvent) => event.preventDefault() },
    })
    await view.key(get('event-standup'), 'PageDown')
    expect(onDateChange).not.toHaveBeenCalled()
  })
})

describe('Scheduler: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({ root: { defaultDate: '2026-11-10' } })
    const refs = view.seen.refs
    const expected: Record<string, string> = {
      root: 'DIV',
      heading: 'H2',
      prev: 'BUTTON',
      today: 'BUTTON',
      next: 'BUTTON',
      grid: 'DIV',
      gridHeader: 'DIV',
      gridBody: 'DIV',
      row: 'DIV',
      headerCell: 'DIV',
      rowHeader: 'DIV',
      slot: 'DIV',
      event: 'DIV',
      move: 'BUTTON',
      resize: 'BUTTON',
      now: 'DIV',
    }
    for (const [name, tag] of Object.entries(expected)) {
      expect(refs[name]?.tagName, name).toBe(tag)
    }
    expect(refs.root).toBe(view.root())
    expect(refs.grid).toBe(get('grid'))
  })

  it('binds ref on the agenda parts', async () => {
    const view = await render({ variant: 'agenda', events: [] })
    expect(view.seen.refs.agenda).toBe(get('agenda'))
    expect(view.seen.refs.empty).toBe(get('empty'))
  })

  it('passes class, style and attributes through and resolves the functions with the state', async () => {
    const view = await render({
      root: {
        class: (state: any) => `is-${state.view}`,
        style: (state: any) => ({ '--view': state.view }),
        'data-extra': 'yes',
      },
      eventPart: { class: (state: any) => (state.grabbed ? 'grabbed' : 'idle') },
    })
    expect(view.root().classList.contains('is-day')).toBe(true)
    expect(view.root().style.getPropertyValue('--view')).toBe('day')
    expect(view.root().getAttribute('data-extra')).toBe('yes')
    expect(get('event-standup').classList.contains('idle')).toBe(true)
  })

  it('renders the Root, the Heading, the Grid and an Event through the render snippet', async () => {
    const view = await render({ renderPart: 'root' })
    expect(view.root().tagName).toBe('I')
    expect(view.root().getAttribute('role')).toBe('group')
    expect(view.root().getAttribute('data-rendered')).toBe('day')
    await view.update({ renderPart: 'heading' })
    expect(get('heading').tagName).toBe('I')
    await view.update({ renderPart: 'grid' })
    expect(get('grid').tagName).toBe('I')
    expect(get('grid').getAttribute('role')).toBe('grid')
    await view.update({ renderPart: 'event' })
    expect(get('event-standup').tagName).toBe('I')
    expect(get('event-standup').getAttribute('role')).toBe('button')
    await view.update({ renderPart: 'today', todayButton: { nativeButton: false } })
    expect(get('today').tagName).toBe('I')
  })

  it('calls the author handlers of the Root beside the part own', async () => {
    const onkeydown = vi.fn()
    const onDateChange = vi.fn()
    const view = await render({ root: { onkeydown, onDateChange } })
    await view.click(get('next'))
    expect(onDateChange).toHaveBeenCalledTimes(1)
    await view.key(get('slot-2026-11-11T09:00'), 'ArrowDown')
    expect(onkeydown).toHaveBeenCalledTimes(1)
  })

  it('takes the author id of the Heading and of a handle, and names the handle by both', async () => {
    await render({ heading: { id: 'mine' }, moveHandle: { id: 'handle' } })
    expect(get('heading').id).toBe('mine')
    expect(get('root').getAttribute('aria-labelledby')).toBe('mine')
    expect(get('move-standup').id).toBe('handle')
    expect(get('move-standup').getAttribute('aria-labelledby')).toBe(
      `handle ${get('event-standup').id}`,
    )
  })

  it('throws a part rendered outside a Root, warning once', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(SchedulerAuditFixture, { target: container, props: { variant: 'orphan' } }),
    ).toThrow('Scheduler.Heading is rendered outside Scheduler.Root')
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.filter((message) => message.includes('Scheduler.Heading'))).toHaveLength(1)
    container.remove()
  })
})
