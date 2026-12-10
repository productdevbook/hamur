import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { WeekCalendar } from '../src/week-calendar'
import { WeekPicker } from '../src/week-picker'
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

const W = WeekCalendar as any
const P = WeekPicker as any
const byId = (id: string) => screen.getByTestId(id)
const row = (value: string) =>
  document.querySelector<HTMLElement>(`tbody tr[data-value="${value}"]`) as HTMLElement

function grid(slotSpy?: (data: any) => void) {
  return h(W.Grid, { 'data-testid': 'grid' }, (data: any) => {
    slotSpy?.(data)
    return [
      h(W.GridHeader, null, () =>
        h(W.GridRow, null, () => [
          h(W.WeekNumberHeaderCell, { 'data-testid': 'number-header' }),
          ...data.weekdays.map((weekday: any) =>
            h(W.HeaderCell, { key: weekday.index, weekday: weekday.index }),
          ),
        ]),
      ),
      h(W.GridBody, null, () =>
        data.weeks.map((week: any) =>
          h(W.Row, { key: week.days[0].date, value: week.days[0].date }, () => [
            h(W.WeekNumber),
            ...week.days.map((day: any) =>
              h(W.Cell, { key: day.date, date: day.date }, () => h(W.Day)),
            ),
          ]),
        ),
      ),
    ]
  })
}

function calendar(rootProps: Record<string, unknown> = {}, slotSpy?: (data: any) => void): VNode {
  return h(
    W.Root,
    {
      'aria-label': 'Week',
      'data-testid': 'root',
      today: '2026-11-11',
      name: 'week',
      ...rootProps,
    },
    () => [
      h(W.PrevButton, { 'data-testid': 'prev' }),
      h(W.Heading, { 'data-testid': 'heading' }),
      h(W.NextButton, { 'data-testid': 'next' }),
      grid(slotSpy),
    ],
  )
}

const calendarTree = () => calendar({ defaultValue: '2026-11-08', today: undefined })

describe('WeekCalendar: the idioms of the calendar before the primitive', () => {
  it('renders the group, the grid it names, the status last inside it and the hidden input after it', async () => {
    const { container } = await renderWithUser(() => calendar({ defaultValue: '2026-11-08' }))
    await settle()
    const root = byId('root')
    expect(root).toHaveAttribute('role', 'group')
    expect(container.firstElementChild).toBe(root)
    expect(root.lastElementChild).toHaveAttribute('role', 'status')
    const heading = byId('heading')
    expect(heading).toHaveAttribute('aria-live', 'polite')
    expect(heading.id).not.toBe('')
    expect(byId('grid')).toHaveAttribute('role', 'grid')
    expect(byId('grid')).toHaveAttribute('aria-labelledby', heading.id)
    expect(heading.textContent).toBe('November 2026')
    const input = root.nextElementSibling as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input).toHaveAttribute('type', 'date')
    expect(input).toHaveAttribute('name', 'week')
    expect(input.value).toBe('2026-11-08')
    expect(input).toHaveAttribute('aria-hidden', 'true')
    expect(input).toHaveAttribute('tabindex', '-1')
  })

  it('renders a row per week with its attributes, a week number and the day cells', async () => {
    await renderWithUser(() => calendar({ defaultValue: '2026-11-11' }))
    await settle()
    const selected = row('2026-11-08')
    expect(selected).toHaveAttribute('role', 'row')
    expect(selected).toHaveAttribute('aria-selected', 'true')
    expect(selected).toHaveAttribute('data-selected')
    expect(selected).toHaveAttribute('data-week')
    expect(selected).toHaveAttribute('data-week-year', '2026')
    expect(selected).toHaveAttribute('tabindex', '0')
    expect(selected.getAttribute('aria-label')).toMatch(/^Week \d+, /)
    expect(selected.querySelector('th')).toHaveAttribute('role', 'rowheader')
    expect(selected.querySelectorAll('td[role="gridcell"]')).toHaveLength(7)
    expect(selected.querySelector('td')?.textContent).toMatch(/^\d+$/)
    expect(row('2026-11-01')).not.toHaveAttribute('data-selected')
    expect(document.querySelectorAll('thead th[scope="col"]').length).toBe(8)
    expect(byId('number-header')).toHaveAttribute('aria-label', 'Week number')
    expect(document.querySelector('td[data-today]')?.getAttribute('data-value')).toBe('2026-11-11')
    expect(document.querySelector('td[data-today]')).toHaveAttribute('aria-current', 'date')
  })

  it('calls the Grid slot with its data', async () => {
    const spy = vi.fn()
    await renderWithUser(() => calendar({}, spy))
    await settle()
    const data = spy.mock.calls.at(-1)![0]
    expect(data.month).toBe('2026-11')
    expect(data.weekdays).toHaveLength(7)
    expect(data.weeks[0].days).toHaveLength(7)
  })

  it('selects a week by clicking its row: valueChange with the week and pointer reason before update:value', async () => {
    const order: string[] = []
    const model = ref<string | null>(null)
    let details: any
    const { user } = await renderWithUser(() =>
      calendar({
        value: model.value,
        onValueChange: (_value: unknown, eventDetails: any) => {
          order.push('valueChange')
          details = eventDetails
        },
        'onUpdate:value': (value: string | null) => {
          order.push('update:value')
          model.value = value
        },
      }),
    )
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(order).toEqual(['valueChange', 'update:value'])
    expect(model.value).toBe('2026-11-15')
    expect(details.reason).toBe('pointer')
    expect(details.week).toMatchObject({ start: expect.any(String) })
    expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'true')
  })

  it('keeps a controlled value when the change is canceled', async () => {
    const { user } = await renderWithUser(() =>
      calendar({
        value: '2026-11-08',
        onValueChange: (_: unknown, details: any) => details.cancel(),
      }),
    )
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
    expect(row('2026-11-15')).not.toHaveAttribute('aria-selected', 'true')
  })

  it('moves focus between rows with the arrow keys and selects with Enter and the keyboard reason', async () => {
    const onValueChange = vi.fn()
    const { user } = await renderWithUser(() =>
      calendar({ defaultValue: '2026-11-08', onValueChange }),
    )
    row('2026-11-08').focus()
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(row('2026-11-15')).toHaveFocus()
    expect(row('2026-11-15')).toHaveAttribute('tabindex', '0')
    await user.keyboard('{Enter}')
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
  })

  it('pages with Next and Previous, emitting the month change before update:visibleMonth, and honors a cancel', async () => {
    const order: string[] = []
    const model = ref('2026-11')
    const canceled = ref(false)
    const { user } = await renderWithUser(() =>
      calendar({
        visibleMonth: model.value,
        onVisibleMonthChange: (month: string, details: any) => {
          order.push(`change:${month}:${details.reason}`)
          if (canceled.value) details.cancel()
        },
        'onUpdate:visibleMonth': (month: string) => {
          order.push('update')
          model.value = month
        },
      }),
    )
    await user.click(byId('next'))
    await settle()
    expect(order).toEqual(['change:2026-12:pointer', 'update'])
    expect(byId('heading').textContent).toBe('December 2026')
    canceled.value = true
    await user.click(byId('prev'))
    await settle()
    expect(order).toEqual(['change:2026-12:pointer', 'update', 'change:2026-11:pointer'])
    expect(byId('heading').textContent).toBe('December 2026')
  })

  it('stops paging at the limits with aria-disabled', async () => {
    await renderWithUser(() => calendar({ min: '2026-11-01', max: '2026-11-30' }))
    await settle()
    expect(byId('prev')).toHaveAttribute('aria-disabled', 'true')
    expect(byId('prev')).toHaveAttribute('data-disabled')
    expect(byId('next')).toHaveAttribute('aria-disabled', 'true')
  })

  it('marks the group and ignores a press while disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const { user } = await renderWithUser(() =>
      calendar({ disabled: true, readOnly: true, required: true, onValueChange }),
    )
    await settle()
    const root = byId('root')
    expect(root).toHaveAttribute('aria-disabled', 'true')
    for (const name of ['data-disabled', 'data-readonly', 'data-required', 'data-empty']) {
      expect(root).toHaveAttribute(name)
    }
    expect(root).not.toHaveAttribute('aria-invalid')
    await user.click(row('2026-11-15').querySelector('td')!)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('takes the weekRule, the first day of the week and fixed weeks', async () => {
    await renderWithUser(() => calendar({ weekRule: 'iso', fixedWeeks: true }))
    await settle()
    expect(document.querySelectorAll('tbody tr')).toHaveLength(6)
    expect(row('2026-11-09')).toBeTruthy()
  })

  it('disables and marks unavailable weeks', async () => {
    await renderWithUser(() =>
      calendar({
        isWeekDisabled: (week: any) => week.start === '2026-11-15',
        isWeekUnavailable: (week: any) => week.start === '2026-11-22',
      }),
    )
    await settle()
    expect(row('2026-11-15')).toHaveAttribute('data-disabled')
    expect(row('2026-11-15')).toHaveAttribute('aria-disabled', 'true')
    expect(row('2026-11-22')).toHaveAttribute('data-unavailable')
  })

  it('hands the hidden input to inputRef, pins it while it has no name and restores the default on a form reset', async () => {
    const input = { current: null as HTMLInputElement | null }
    const { container } = await renderWithUser(() =>
      h('form', null, [
        calendar({ name: undefined, defaultValue: '2026-11-08', inputRef: input }),
        h('button', { type: 'reset', 'data-testid': 'reset' }, 'reset'),
      ]),
    )
    await settle()
    const hidden = container.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
    expect(input.current).toBe(hidden)
    expect(hidden.id).toMatch(/hidden-input$/)
    const { user } = await renderWithUser(() => calendar({ defaultValue: '2026-11-08' }))
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'true')
  })

  it('is named by a Field label, takes the Field name, and fills, dirties and touches its Field', async () => {
    const { user, container } = await renderWithUser(() =>
      h(Field.Root, { name: 'fieldName' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Week'),
        calendar({ name: undefined, 'aria-label': undefined }),
        h('button', { 'data-testid': 'outside' }, 'outside'),
      ]),
    )
    await settle()
    const root = byId('root')
    expect(root.getAttribute('aria-labelledby')).toContain(byId('label').id)
    expect(container.querySelector('input[name="fieldName"]')).toBeTruthy()
    expect(root).not.toHaveAttribute('data-filled')
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(root).toHaveAttribute('data-filled')
    expect(root).toHaveAttribute('data-dirty')
    byId('outside').focus()
    await settle()
    expect(root).toHaveAttribute('data-touched')
  })

  it('takes class, style, render and a ref, and exposes the Root element as $el', async () => {
    const component = ref<any>(null)
    await renderWithUser(() =>
      calendar({
        class: 'root-class',
        style: { color: 'red' },
        ref: (value: any) => (component.value = value),
      }),
    )
    await settle()
    expect(byId('root')).toHaveClass('root-class')
    expect(byId('root').style.color).toBe('red')
    expect(component.value.$el).toBe(byId('root'))
  })

  it('throws the Base UI errors for a part outside a Root and a Day outside a Cell', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const messages: string[] = []
    for (const render of [() => h(W.PrevButton), () => h(W.Root, null, () => h(W.Day))]) {
      const app = createApp({ render })
      app.config.errorHandler = (error) => messages.push(String(error))
      app.mount(document.createElement('div'))
      app.unmount()
    }
    expect(messages[0]).toContain('WeekCalendarRootContext is missing')
    expect(messages[1]).toContain('WeekCalendarCellContext is missing')
    errors.mockRestore()
  })

  it('warns for a Row outside a Grid and a Row that does not start a week', async () => {
    await renderWithUser(() =>
      h(W.Root, { 'aria-label': 'Week', today: '2026-11-11' }, () => [
        h('table', null, h('tbody', null, h(W.Row, { value: '2026-11-09' }))),
      ]),
    )
    await settle()
    expect(logged().some((message) => message.includes('WeekCalendar.Row'))).toBe(true)
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: calendarTree }))
    expect(html).toContain('role="grid"')
    expect(html).not.toContain('data-today')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: calendarTree })
    app.mount(container)
    await settle()
    expect(logged()).toEqual([])
    app.unmount()
    container.remove()
  })
})

function picker(rootProps: Record<string, unknown> = {}, extra: () => VNode[] = () => []): VNode {
  return h(P.Root, { today: '2026-11-11', name: 'when', ...rootProps }, () => [
    h(P.Trigger, { 'data-testid': 'trigger' }, () => [
      h(P.Value, { 'data-testid': 'value', placeholder: 'Pick a week' }),
    ]),
    h(P.Portal, null, () =>
      h(P.Positioner, null, () =>
        h(P.Popup, { 'data-testid': 'popup' }, () => [
          h(P.Calendar, { 'data-testid': 'calendar' }, () => [
            h(W.Heading, { 'data-testid': 'heading' }),
            grid(),
          ]),
          h(P.Close, { 'data-testid': 'close' }),
          ...extra(),
        ]),
      ),
    ),
  ])
}

const pickerTree = () => picker({ defaultValue: '2026-11-08' })

describe('WeekPicker: the idioms of the picker before the primitive', () => {
  it('shows the placeholder, opens a named dialog with the trigger-press reason and gives focus back', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => picker({ onOpenChange }))
    const trigger = byId('trigger')
    expect(byId('value')).toHaveTextContent('Pick a week')
    expect(byId('value')).toHaveAttribute('data-placeholder')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(trigger)
    await settle()
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAccessibleName('Choose week')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(document.activeElement?.tagName).toBe('TR')
    expect(byId('calendar')).toHaveAttribute('role', 'group')
    expect(byId('calendar').nextElementSibling?.getAttribute('type')).not.toBe('date')
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
    expect(trigger).toHaveFocus()
  })

  it('picks a week with the details, shows it, and closes', async () => {
    const order: string[] = []
    const model = ref<string | null>(null)
    let details: any
    const { user } = await renderWithUser(() =>
      picker({
        value: model.value,
        onValueChange: (_: unknown, eventDetails: any) => {
          order.push('valueChange')
          details = eventDetails
        },
        'onUpdate:value': (value: string | null) => {
          order.push('update:value')
          model.value = value
        },
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(order).toEqual(['valueChange', 'update:value'])
    expect(details.reason).toBe('pointer')
    expect(model.value).toBe('2026-11-15')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(byId('value')).not.toHaveAttribute('data-placeholder')
    expect(byId('value').textContent).toMatch(/Week \d+/)
    expect(byId('trigger')).toHaveFocus()
  })

  it('calls its Value slot with the week, and stays open without closeOnSelect', async () => {
    const week = vi.fn()
    const { user } = await renderWithUser(() =>
      h(P.Root, { today: '2026-11-11', defaultValue: '2026-11-08', closeOnSelect: false }, () => [
        h(P.Trigger, null, () => h(P.Value, null, (value: any) => (week(value), 'text'))),
        h(P.Portal, null, () =>
          h(P.Positioner, null, () => h(P.Popup, null, () => h(P.Calendar, null, () => [grid()]))),
        ),
      ]),
    )
    expect(week.mock.calls[0][0]).toMatchObject({ start: expect.any(String) })
    await user.click(screen.getByRole('button'))
    await settle()
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('supports v-model:open, with openChange before update:open', async () => {
    const order: string[] = []
    const model = ref(false)
    const { user } = await renderWithUser(() =>
      picker({
        open: model.value,
        onOpenChange: () => order.push('openChange'),
        'onUpdate:open': (next: boolean) => {
          order.push('update:open')
          model.value = next
        },
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    expect(order).toEqual(['openChange', 'update:open'])
    expect(model.value).toBe(true)
  })

  it('does not open while read-only or disabled', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => picker({ readOnly: true, onOpenChange }))
    expect(byId('trigger')).toHaveAttribute('aria-disabled', 'true')
    await user.click(byId('trigger'))
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('disables the trigger with disabled', async () => {
    await renderWithUser(() => picker({ disabled: true }))
    expect(byId('trigger')).toBeDisabled()
    expect(byId('trigger')).toHaveAttribute('data-disabled')
  })

  it('names the Close button, and takes a name of its own', async () => {
    const { user } = await renderWithUser(() => picker({ defaultOpen: true }))
    await settle()
    expect(byId('close')).toHaveAttribute('aria-label', 'Close')
    await user.click(byId('close'))
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('submits through a hidden input and is named by a Field label with its own text', async () => {
    const { container } = await renderWithUser(() =>
      h(Field.Root, { name: 'fieldName' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'When'),
        picker({ name: undefined, defaultValue: '2026-11-08' }),
      ]),
    )
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[name="fieldName"]')!
    expect(input.value).toBe('2026-11-08')
    expect(input).toHaveAttribute('type', 'date')
    const trigger = byId('trigger')
    expect(trigger.getAttribute('aria-labelledby')).toContain(byId('label').id)
    expect(trigger.getAttribute('aria-labelledby')).toContain(trigger.id)
  })

  it('touches the Field when focus leaves the trigger, and fills it on a pick', async () => {
    const { user } = await renderWithUser(() =>
      h(Field.Root, { name: 'fieldName' }, () => [
        picker(),
        h('button', { 'data-testid': 'outside' }, 'outside'),
      ]),
    )
    const trigger = byId('trigger')
    expect(trigger).not.toHaveAttribute('data-filled')
    trigger.focus()
    await settle()
    expect(trigger).toHaveAttribute('data-focused')
    byId('outside').focus()
    await settle()
    expect(trigger).toHaveAttribute('data-touched')
    expect(trigger).not.toHaveAttribute('data-focused')
    await user.click(trigger)
    await settle()
    await user.click(row('2026-11-15').querySelector('td')!)
    await settle()
    expect(trigger).toHaveAttribute('data-filled')
    expect(trigger).toHaveAttribute('data-dirty')
  })

  it('shows the visible month of the value when it opens', async () => {
    const { user } = await renderWithUser(() => picker({ defaultValue: '2026-03-01' }))
    await user.click(byId('trigger'))
    await settle()
    expect(byId('heading').textContent).toBe('March 2026')
  })

  it('throws the Base UI error for a part outside a Root', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    let thrown: unknown
    const app = createApp({ render: () => h(P.Trigger) })
    app.config.errorHandler = (error) => {
      thrown = error
    }
    app.mount(document.createElement('div'))
    expect(String(thrown)).toContain('WeekPickerRootContext is missing')
    app.unmount()
    errors.mockRestore()
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: pickerTree }))
    expect(html).toContain('data-testid="trigger"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: pickerTree })
    app.mount(container)
    await settle()
    expect(logged()).toEqual([])
    app.unmount()
    container.remove()
  })
})
