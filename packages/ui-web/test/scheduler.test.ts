import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/scheduler/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

const EVENTS = [
  { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
]

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount({
  attributes = '',
  view = 'week',
  layout = '<hamur-scheduler-grid></hamur-scheduler-grid>',
} = {}) {
  const container = document.createElement('div')
  container.innerHTML = `
    <hamur-scheduler locale="en-US" today="2026-11-10" now="2026-11-10T09:10"
      min-time="08:00" max-time="14:00" ${attributes}>
      <hamur-scheduler-heading></hamur-scheduler-heading>
      <hamur-scheduler-prev-button><button type="button"></button></hamur-scheduler-prev-button>
      <hamur-scheduler-next-button><button type="button"></button></hamur-scheduler-next-button>
      ${layout}
    </hamur-scheduler>`
  const root = container.querySelector<HTMLElement & Record<string, unknown>>('hamur-scheduler')!
  root.events = EVENTS
  root.view = view
  document.body.append(container)
  await tick()
  return root
}

const grid = () => document.querySelector<HTMLElement>('hamur-scheduler-grid')!
const headerDays = () =>
  [...grid().querySelectorAll('hamur-scheduler-header-cell[date]')].map((cell) =>
    cell.getAttribute('date'),
  )
const slot = (start: string) =>
  grid().querySelector<HTMLElement>(`hamur-scheduler-slot[start="${start}"]`)!
const tabStops = () =>
  [...grid().querySelectorAll<HTMLElement>('hamur-scheduler-slot[tabindex="0"]')].map(
    (cell) => cell.getAttribute('start') ?? cell.getAttribute('date'),
  )

describe('Scheduler rendering its own Grid and Agenda', () => {
  it('renders the week from the locale’s first day, with a row per slot and today’s tab stop', async () => {
    await mount()
    expect(grid().getAttribute('role')).toBe('grid')
    expect(headerDays()).toEqual([
      '2026-11-08',
      '2026-11-09',
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
    ])
    expect(
      grid().querySelectorAll('hamur-scheduler-grid-body > hamur-scheduler-grid-row'),
    ).toHaveLength(12)
    expect(slot('2026-11-10T09:00').getAttribute('role')).toBe('gridcell')
    expect(tabStops()).toEqual(['2026-11-10T09:00'])
    expect(document.querySelector('hamur-scheduler-heading')!.textContent).not.toBe('')
    const heading = document.querySelector('hamur-scheduler-heading')!
    expect(heading.getAttribute('role')).toBe('heading')
    expect(heading.getAttribute('aria-level')).toBe('2')
    expect(grid().querySelector('hamur-scheduler-row-header')!.textContent).toBe('All day')
  })

  it('renders each Event with its title and its handles right after it, and an all-day one without resize handles', async () => {
    await mount()
    const standup = slot('2026-11-10T09:30')
    expect([...standup.children].map((child) => child.localName)).toEqual([
      'hamur-scheduler-event',
      'hamur-scheduler-move-handle',
      'hamur-scheduler-resize-handle',
      'hamur-scheduler-resize-handle',
    ])
    expect(standup.firstElementChild!.textContent).toBe('Standup')
    expect(standup.firstElementChild!.getAttribute('role')).toBe('button')
    const offsite = grid().querySelector('hamur-scheduler-slot[date="2026-11-12"]')!
    expect([...offsite.children].map((child) => child.localName)).toEqual([
      'hamur-scheduler-event',
      'hamur-scheduler-move-handle',
    ])
    expect(slot('2026-11-10T08:00').querySelector('hamur-scheduler-now-indicator')).not.toBe(null)
  })

  it('moves focus and the tab stop with the arrows, keeping the slot elements', async () => {
    await mount()
    const before = slot('2026-11-10T09:30')
    slot('2026-11-10T09:00').focus()
    await userEvent.keyboard('{ArrowDown}')
    await tick()
    expect(document.activeElement).toBe(before)
    expect(slot('2026-11-10T09:30')).toBe(before)
    expect(tabStops()).toEqual(['2026-11-10T09:30'])
  })

  it('selects the focused slot on Enter and fires valuechange', async () => {
    const root = await mount()
    const values: unknown[] = []
    root.addEventListener('valuechange', (event) =>
      values.push((event as CustomEvent).detail.value),
    )
    slot('2026-11-11T10:00').focus()
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(values).toEqual([{ start: '2026-11-11T10:00', end: '2026-11-11T11:00' }])
    expect(slot('2026-11-11T10:00').getAttribute('aria-selected')).toBe('true')
  })

  it('requests a keyboard move of an Event through eventchange', async () => {
    const root = await mount()
    const changes: unknown[] = []
    root.addEventListener('eventchange', (event) =>
      changes.push((event as CustomEvent).detail.value),
    )
    slot('2026-11-10T09:30')
      .querySelector<HTMLButtonElement>('hamur-scheduler-move-handle button')!
      .focus()
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(document.querySelector('hamur-scheduler-placeholder')).not.toBe(null)
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await tick()
    expect(changes).toEqual([
      expect.objectContaining({
        id: 'standup',
        start: '2026-11-10T09:45',
        end: '2026-11-10T10:15',
      }),
    ])
  })

  it('shows the next week after the NextButton', async () => {
    await mount()
    await userEvent.click(document.querySelector('hamur-scheduler-next-button button')!)
    await tick()
    expect(headerDays()[0]).toBe('2026-11-15')
  })

  it('renders the month grid by weekday and week', async () => {
    await mount({ view: 'month' })
    expect(grid().querySelectorAll('hamur-scheduler-header-cell[weekday]')).toHaveLength(7)
    expect(grid().querySelectorAll('hamur-scheduler-slot[date]')).toHaveLength(35)
    expect(tabStops()).toEqual(['2026-11-10'])
  })

  it('renders the agenda’s days with their headings before the author’s Empty', async () => {
    await mount({
      view: 'agenda',
      attributes: 'agenda-days="3"',
      layout:
        '<hamur-scheduler-agenda><hamur-scheduler-empty>No events</hamur-scheduler-empty></hamur-scheduler-agenda>',
    })
    const agenda = document.querySelector('hamur-scheduler-agenda')!
    expect(
      [...agenda.children].map((child) => child.getAttribute('date') ?? child.localName),
    ).toEqual(['2026-11-10', '2026-11-11', '2026-11-12', 'hamur-scheduler-empty'])
    const day = agenda.firstElementChild!
    expect(day.querySelector('hamur-scheduler-agenda-heading time')!.getAttribute('datetime')).toBe(
      '2026-11-10',
    )
    expect(day.querySelector('hamur-scheduler-event')!.textContent).toBe('Standup')
  })

  it('keeps a Grid the author wrote', async () => {
    await mount({
      layout:
        '<hamur-scheduler-grid><hamur-scheduler-grid-body><hamur-scheduler-grid-row><hamur-scheduler-slot start="2026-11-10T09:00"></hamur-scheduler-slot></hamur-scheduler-grid-row></hamur-scheduler-grid-body></hamur-scheduler-grid>',
    })
    expect(grid().querySelectorAll('hamur-scheduler-slot')).toHaveLength(1)
    expect(grid().querySelector('hamur-scheduler-grid-header')).toBe(null)
  })
})
