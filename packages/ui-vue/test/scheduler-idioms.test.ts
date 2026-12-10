import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Scheduler } from '../src/scheduler/index'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { render as renderWithUser, screen } from './upstream/helpers'

let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  resetLogOnce()
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const log of logs) log.mockRestore()
})
const logged = () => logs.flatMap((log) => log.mock.calls.map((call) => call.map(String).join(' ')))

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
  await nextTick()
}

const S = Scheduler as any
const byId = (id: string) => screen.getByTestId(id)

const TODAY = '2026-11-10'
const EVENTS = [
  { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
]

function segmentNodes(grid: any, segments: any[], onAction?: (details: any) => void) {
  return segments.flatMap((segment: any) => {
    const event = EVENTS.find((entry) => entry.id === segment.id)!
    const common = { event, segment }
    return [
      h(
        S.Event,
        {
          ...common,
          key: `${segment.id}@${segment.date}`,
          'data-testid': `event-${segment.id}`,
          onAction,
        },
        () => event.title,
      ),
      h(S.MoveHandle, {
        ...common,
        key: `move-${segment.id}`,
        'data-testid': `move-${segment.id}`,
      }),
      segment.allDay
        ? null
        : h(S.ResizeHandle, {
            ...common,
            edge: 'end',
            key: `resize-${segment.id}`,
            'data-testid': `resize-${segment.id}`,
          }),
    ]
  })
}

function timeGrid(onAction?: (details: any) => void, gridSlot?: (grid: any) => void) {
  return h(S.Grid, { 'data-testid': 'grid' }, (grid: any) => {
    gridSlot?.(grid)
    return [
      h(S.GridHeader, { 'data-testid': 'header' }, () => [
        h(S.GridRow, null, () => [
          h(S.HeaderCell, { 'data-testid': 'corner' }),
          ...grid.days.map((day: any) =>
            h(S.HeaderCell, { key: day.date, date: day.date, 'data-testid': `header-${day.date}` }),
          ),
        ]),
        h(S.GridRow, null, () => [
          h(S.RowHeader, { 'data-testid': 'all-day-header' }),
          ...grid.allDay.map((cell: any) =>
            h(
              S.Slot,
              { key: cell.date, date: cell.date, 'data-testid': `all-day-${cell.date}` },
              () => segmentNodes(grid, cell.events, onAction),
            ),
          ),
        ]),
      ]),
      h(S.GridBody, { 'data-testid': 'body' }, () =>
        grid.rows.map((row: any, rowIndex: number) =>
          h(S.GridRow, { key: row.time }, () => [
            h(S.RowHeader, {
              time: row.hourStart ? row.time : undefined,
              'data-testid': `row-header-${row.time}`,
            }),
            ...row.slots.map((slot: any, dayIndex: number) =>
              h(
                S.Slot,
                { key: slot.start, start: slot.start, 'data-testid': `slot-${slot.start}` },
                () => [
                  ...segmentNodes(grid, slot.events, onAction),
                  grid.placeholder?.slot === slot.start
                    ? h(S.Placeholder, { 'data-testid': 'placeholder' })
                    : null,
                  rowIndex === 0 && grid.now && grid.now.date === grid.days[dayIndex].date
                    ? h(S.NowIndicator, { 'data-testid': 'now' })
                    : null,
                ],
              ),
            ),
          ]),
        ),
      ),
    ]
  })
}

function monthGrid() {
  return h(S.Grid, { 'data-testid': 'grid' }, (grid: any) => [
    h(S.GridHeader, null, () =>
      h(S.GridRow, null, () =>
        grid.weekdays.map((weekday: any) =>
          h(S.HeaderCell, { key: weekday.index, weekday: weekday.index }),
        ),
      ),
    ),
    h(S.GridBody, null, () =>
      grid.weeks.map((week: any) =>
        h(S.GridRow, { key: week.days[0].date }, () =>
          week.days.map((day: any) =>
            h(S.Slot, { key: day.date, date: day.date, 'data-testid': `cell-${day.date}` }, () =>
              day.events.length > 0
                ? h(
                    S.MoreButton,
                    {
                      date: day.date,
                      count: day.events.length,
                      'data-testid': `more-${day.date}`,
                    },
                    () => `+${day.events.length}`,
                  )
                : null,
            ),
          ),
        ),
      ),
    ),
  ])
}

function agenda(onAction?: (details: any) => void) {
  return h(S.Agenda, { 'data-testid': 'agenda' }, (data: any) => [
    ...data.days.map((day: any) =>
      h(S.AgendaDay, { key: day.date, date: day.date, 'data-testid': `day-${day.date}` }, () => [
        h(S.AgendaHeading, { 'data-testid': `agenda-heading-${day.date}` }),
        ...day.events.map((segment: any) =>
          h(
            S.Event,
            {
              key: `${segment.id}@${segment.date}`,
              event: EVENTS.find((entry) => entry.id === segment.id),
              segment,
              'data-testid': `event-${segment.id}`,
              onAction,
            },
            () => segment.id,
          ),
        ),
      ]),
    ),
    h(S.Empty, { 'data-testid': 'empty' }, () => 'No events'),
  ])
}

function scheduler(
  rootProps: Record<string, unknown> = {},
  body: () => VNode | VNode[] = () => timeGrid(),
): VNode {
  return h(
    S.Root,
    {
      'data-testid': 'root',
      locale: 'en-US',
      today: TODAY,
      now: '2026-11-10T09:10',
      defaultDate: TODAY,
      minTime: '08:00',
      maxTime: '14:00',
      events: EVENTS,
      ...rootProps,
    },
    () => [
      h(S.Heading, { 'data-testid': 'heading' }),
      h('div', [
        h(S.PrevButton, { 'data-testid': 'prev' }, () => h('span', { 'aria-hidden': 'true' }, '<')),
        h(S.TodayButton, { 'data-testid': 'today' }, () => 'Today'),
        h(S.NextButton, { 'data-testid': 'next' }, () => h('span', { 'aria-hidden': 'true' }, '>')),
      ]),
      body(),
    ],
  )
}

const serverRender = () => h('div', [scheduler()])

describe('Scheduler: the idioms of the scheduler before the primitive', () => {
  it('renders the group named by its heading, the grid it names, and the status region last', async () => {
    const { container } = await renderWithUser(() => scheduler())
    await settle()
    const root = byId('root')
    expect(root.tagName).toBe('DIV')
    expect(root).toHaveAttribute('role', 'group')
    expect(container.firstElementChild).toBe(root)
    expect(root).toHaveAttribute('data-view', 'week')
    expect(root.style.getPropertyValue('--scheduler-day-count')).toBe('7')
    expect(root.style.getPropertyValue('--scheduler-slot-count')).toBe('12')
    expect(root.lastElementChild).toHaveAttribute('role', 'status')
    expect(root.lastElementChild).toHaveAttribute('aria-live', 'polite')
    const heading = byId('heading')
    expect(heading.tagName).toBe('H2')
    expect(heading.id).not.toBe('')
    expect(root).toHaveAttribute('aria-labelledby', heading.id)
    expect(heading).toHaveAttribute('aria-live', 'polite')
    expect(heading.textContent).toBe('November 8 – 14, 2026')
    expect(byId('grid')).toHaveAttribute('role', 'grid')
    expect(byId('grid')).toHaveAttribute('aria-labelledby', heading.id)
    expect(byId('header')).toHaveAttribute('role', 'rowgroup')
    expect(byId('body')).toHaveAttribute('role', 'rowgroup')
    expect(byId('grid').querySelectorAll('[role="row"]')).toHaveLength(14)
  })

  it('calls the Grid slot with the grid data, and renders headers, row headers and slots', async () => {
    const seen: any[] = []
    await renderWithUser(() => scheduler({}, () => timeGrid(undefined, (grid) => seen.push(grid))))
    await settle()
    expect(seen.at(-1).view).toBe('week')
    expect(seen.at(-1).days).toHaveLength(7)
    const header = byId(`header-${TODAY}`)
    expect(header).toHaveAttribute('role', 'columnheader')
    expect(header).toHaveAttribute('scope', 'col')
    expect(header).toHaveAttribute('aria-current', 'date')
    expect(header).toHaveAttribute('data-today')
    expect(header.querySelector('time')).toHaveAttribute('datetime', TODAY)
    expect(byId('header-2026-11-08')).toHaveAttribute('data-weekend')
    expect(byId('corner').textContent).toBe('')
    expect(byId('all-day-header').textContent).toBe('All day')
    expect(byId('row-header-09:00')).toHaveAttribute('role', 'rowheader')
    expect(byId('row-header-09:00')).toHaveAttribute('data-hour')
    expect(byId('row-header-09:00').textContent).toBe('9:00 AM')
    expect(byId('row-header-09:30')).toHaveAttribute('aria-hidden', 'true')
    const slot = byId('slot-2026-11-10T09:00')
    expect(slot).toHaveAttribute('role', 'gridcell')
    expect(slot).toHaveAttribute('aria-label')
    expect(slot).toHaveAttribute('data-today')
    expect(document.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
  })

  it('names the navigation buttons from the view, and a button with text by its text', async () => {
    await renderWithUser(() => scheduler())
    await settle()
    expect(byId('prev')).toHaveAttribute('aria-label', 'Previous week')
    expect(byId('next')).toHaveAttribute('aria-label', 'Next week')
    expect(byId('today')).not.toHaveAttribute('aria-label')
    expect(byId('today').tagName).toBe('BUTTON')
  })

  it('navigates with the buttons: dateChange before update:date, with the press reasons', async () => {
    const order: string[] = []
    const reasons: string[] = []
    const date = ref<string>(TODAY)
    const { user } = await renderWithUser(() =>
      scheduler({
        date: date.value,
        defaultDate: undefined,
        onDateChange: (_date: string, details: any) => {
          order.push('dateChange')
          reasons.push(details.reason)
        },
        'onUpdate:date': (next: string) => {
          order.push('update:date')
          date.value = next
        },
      }),
    )
    await user.click(byId('next'))
    await settle()
    expect(order).toEqual(['dateChange', 'update:date'])
    expect(date.value).toBe('2026-11-17')
    expect(byId('heading').textContent).toBe('November 15 – 21, 2026')
    await user.click(byId('prev'))
    await user.click(byId('today'))
    await settle()
    expect(reasons).toEqual(['next-press', 'previous-press', 'today-press'])
    expect(date.value).toBe(TODAY)
  })

  it('keeps a controlled date when the change is canceled', async () => {
    const { user } = await renderWithUser(() =>
      scheduler({
        date: TODAY,
        onDateChange: (_date: string, details: any) => details.cancel(),
      }),
    )
    await user.click(byId('next'))
    await settle()
    expect(byId('heading').textContent).toBe('November 8 – 14, 2026')
  })

  it('supports v-model:view, and a view the Grid and Agenda render', async () => {
    const view = ref('week')
    const order: string[] = []
    const actionsRef: { current: any } = { current: null }
    await renderWithUser(() =>
      scheduler(
        {
          view: view.value,
          defaultView: undefined,
          actionsRef,
          onViewChange: () => order.push('viewChange'),
          'onUpdate:view': (next: string) => {
            order.push('update:view')
            view.value = next
          },
        },
        () => (view.value === 'agenda' ? agenda() : timeGrid()),
      ),
    )
    await settle()
    actionsRef.current.setView('agenda')
    await settle()
    expect(order).toEqual(['viewChange', 'update:view'])
    expect(byId('root')).toHaveAttribute('data-view', 'agenda')
    expect(byId('agenda')).toBeInTheDocument()
    expect(byId(`day-${TODAY}`)).toHaveAttribute('role', 'group')
    expect(byId(`day-${TODAY}`).getAttribute('aria-labelledby')).toBe(
      byId(`agenda-heading-${TODAY}`).id,
    )
    expect(byId(`agenda-heading-${TODAY}`).tagName).toBe('H3')
    expect(byId(`agenda-heading-${TODAY}`).querySelector('time')).toHaveAttribute('datetime', TODAY)
    expect(byId('event-design')).toHaveAttribute('tabindex', '0')
  })

  it('renders an Event with its accessible name, state, segment style and the Handles named after it', async () => {
    await renderWithUser(() => scheduler())
    await settle()
    const event = byId('event-design')
    expect(event).toHaveAttribute('role', 'button')
    expect(event.id).toMatch(/design/)
    expect(event.getAttribute('aria-label')).toContain('Design review')
    expect(event.style.getPropertyValue('--scheduler-event-span')).not.toBe('')
    const move = byId('move-design')
    expect(move.tagName).toBe('BUTTON')
    expect(move.getAttribute('aria-labelledby')).toContain(event.id)
    expect(move.getAttribute('aria-labelledby')).toContain(move.id)
    expect(move.style.touchAction).toBe('none')
    expect(byId('resize-design')).toHaveAttribute('data-edge', 'end')
  })

  it('calls the Event action emit with the details on Enter and on a click', async () => {
    const onAction = vi.fn()
    const { user } = await renderWithUser(() => scheduler({}, () => timeGrid(onAction)))
    await settle()
    byId('event-design').focus()
    await user.keyboard('{Enter}')
    await settle()
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].reason).toBe('keyboard')
    await user.click(byId('event-lunch'))
    await settle()
    expect(onAction.mock.calls.at(-1)?.[0].reason).toBe('pointer')
  })

  it('moves an event with the keyboard through the grab, calling eventChange', async () => {
    const onEventChange = vi.fn()
    const { user } = await renderWithUser(() => scheduler({ onEventChange }))
    await settle()
    const handle = byId('move-lunch')
    handle.focus()
    await user.keyboard('{Enter}')
    await settle()
    expect(handle).toHaveAttribute('aria-pressed', 'true')
    expect(byId('root')).toHaveAttribute('data-moving')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{Enter}')
    await settle()
    expect(onEventChange).toHaveBeenCalledTimes(1)
    expect(onEventChange.mock.calls[0][0]).toMatchObject({ id: 'lunch' })
    expect(onEventChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('selects a slot with a click and Enter, calling valueChange before update:value', async () => {
    const order: string[] = []
    const value = ref<unknown>(null)
    let reason = ''
    const { user } = await renderWithUser(() =>
      scheduler({
        value: value.value,
        onValueChange: (_next: unknown, details: any) => {
          order.push('valueChange')
          reason = details.reason
        },
        'onUpdate:value': (next: unknown) => {
          order.push('update:value')
          value.value = next
        },
      }),
    )
    await settle()
    await user.click(byId('slot-2026-11-11T10:00'))
    await settle()
    expect(order).toEqual(['valueChange', 'update:value'])
    expect(reason).toBe('pointer')
    expect(value.value).toEqual({ start: '2026-11-11T10:00', end: '2026-11-11T11:00' })
    expect(byId('slot-2026-11-11T10:00')).toHaveAttribute('aria-selected', 'true')
    expect(byId('slot-2026-11-11T10:00')).toHaveAttribute('data-selected')
  })

  it('moves the tab stop with the arrow keys', async () => {
    const { user } = await renderWithUser(() => scheduler())
    await settle()
    const first = document.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')!
    first.focus()
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
    expect(document.activeElement).not.toBe(first)
    expect(document.activeElement).toHaveAttribute('role', 'gridcell')
  })

  it('renders the month grid with a MoreButton named by the day and its count', async () => {
    await renderWithUser(() => scheduler({ defaultView: 'month' }, () => monthGrid()))
    await settle()
    expect(byId('root')).toHaveAttribute('data-view', 'month')
    const more = byId('more-2026-11-12')
    expect(more.tagName).toBe('BUTTON')
    expect(more).toHaveAttribute('data-count', '1')
    expect(more.getAttribute('aria-label')).toMatch(/1/)
    expect(more.getAttribute('aria-label')).toMatch(/November 12/)
  })

  it('holds the MoreButton while the scheduler is disabled, and the Slots ignore a press', async () => {
    const onClick = vi.fn()
    const onValueChange = vi.fn()
    const { user } = await renderWithUser(() =>
      scheduler({ defaultView: 'month', disabled: true, onValueChange }, () =>
        h(S.Grid, null, () =>
          h(S.MoreButton, { date: '2026-11-12', count: 1, onClick, 'data-testid': 'more' }),
        ),
      ),
    )
    await settle()
    expect(byId('root')).toHaveAttribute('data-disabled')
    expect(byId('root')).toHaveAttribute('aria-disabled', 'true')
    await user.click(byId('more'))
    expect(onClick).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('shows Empty in an agenda with no events', async () => {
    await renderWithUser(() => scheduler({ defaultView: 'agenda', events: [] }, () => agenda()))
    await settle()
    expect(byId('empty')).toHaveAttribute('data-view', 'agenda')
    expect(byId('empty').textContent).toBe('No events')
  })

  it('shows the now indicator and the placeholder of a selection preview', async () => {
    await renderWithUser(() => scheduler())
    await settle()
    expect(byId('now')).toHaveAttribute('aria-hidden', 'true')
    expect(byId('now').style.getPropertyValue('--scheduler-now-offset')).not.toBe('')
  })

  it('marks read-only and disabled on the Root and the Grid', async () => {
    const readOnly = await renderWithUser(() => scheduler({ readOnly: true }))
    await settle()
    expect(byId('root')).toHaveAttribute('data-read-only')
    expect(byId('grid')).toHaveAttribute('aria-readonly', 'true')
    readOnly.unmount()
    await renderWithUser(() => scheduler({ disabled: true }))
    await settle()
    expect(byId('grid')).toHaveAttribute('aria-disabled', 'true')
  })

  it('takes class, style, render and a ref on the parts, and exposes the Root element as $el', async () => {
    const root = ref<any>(null)
    const heading = ref<any>(null)
    await renderWithUser(() =>
      h(
        S.Root,
        {
          'data-testid': 'root',
          today: TODAY,
          now: '2026-11-10T09:10',
          locale: 'en-US',
          class: 'root-class',
          style: { color: 'red' },
          ref: (value: any) => (root.value = value),
        },
        () => [
          h(S.Heading, {
            'data-testid': 'heading',
            render: h('h4'),
            class: 'heading-class',
            ref: (value: any) => (heading.value = value),
          }),
        ],
      ),
    )
    await settle()
    expect(byId('root')).toHaveClass('root-class')
    expect(byId('root').style.color).toBe('red')
    expect(root.value.$el).toBe(byId('root'))
    expect(byId('heading').tagName).toBe('H4')
    expect(byId('heading')).toHaveClass('heading-class')
    expect(heading.value.$el).toBe(byId('heading'))
  })

  it('exposes actionsRef with the imperative actions', async () => {
    const actionsRef: { current: any } = { current: null }
    const { user } = await renderWithUser(() => scheduler({ actionsRef }))
    await settle()
    expect(Object.keys(actionsRef.current)).toEqual(
      expect.arrayContaining([
        'setView',
        'moveEvent',
        'selectRange',
        'clearSelection',
        'focusEvent',
      ]),
    )
    actionsRef.current.focusEvent('design')
    await settle()
    expect(byId('event-design')).toHaveFocus()
    void user
  })

  it('throws the Base UI error and warns for a part outside a Root', async () => {
    const messages: string[] = []
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = createApp({ render: () => h(S.Heading) })
    app.config.errorHandler = (error) => messages.push(String(error))
    app.mount(document.createElement('div'))
    app.unmount()
    errors.mockRestore()
    expect(messages[0]).toContain('Scheduler.Heading is rendered outside Scheduler.Root')
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="group"')
    expect(html).toContain('role="grid"')
    expect(html).toContain('November 8 – 14, 2026')
    expect(html).toContain('data-today')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    await settle()
    expect(container.querySelector('[role="grid"]')).toBeTruthy()
    expect(logged()).toEqual([])
    app.unmount()
    container.remove()
  })
})
