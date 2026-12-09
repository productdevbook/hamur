// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { bindPart } from '../../src/primitive'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('the calendar primitives in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let dom: {
    layer: typeof import('../../src/calendar-primitive')
    range: typeof import('../../src/range-calendar')
    month: typeof import('../../src/month-calendar')
    year: typeof import('../../src/year-calendar')
  }
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    dom = {
      layer: await import('../../src/calendar-primitive'),
      range: await import('../../src/range-calendar'),
      month: await import('../../src/month-calendar'),
      year: await import('../../src/year-calendar'),
    }
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (primitive: unknown, options: Record<string, unknown>) => {
    const instance = k.kernel.createInstance(primitive as never, {
      host: k.testHost.host(),
      options: { 'aria-label': 'Date', locale: 'en-US', today: '2026-11-07', ...options },
    })
    const render = (
      slot: string,
      tag: string,
      props: Record<string, unknown> = {},
      parent?: Element,
    ) => {
      const part = mount(instance as never, slot, { tag, props, container: () => parent })
      unmounts.push(part.unmount)
      return part.element
    }
    return { instance, render }
  }

  /** A day calendar: Previous, Next, the grid of its first month with one Cell per day, the inputs. */
  const dayCalendar = (primitive: unknown, options: Record<string, unknown> = {}) => {
    const { instance, render } = create(primitive, options)
    const root = render('root', 'div')
    const prev = render('prevButton', 'button', {}, root)
    const next = render('nextButton', 'button', {}, root)
    const grid = render('grid', 'table', { key: 0, offset: 0 }, root)
    const model = dom.layer.calendarModel(instance.state, instance.options)
    const cells = new Map<string, Element>()
    for (const week of dom.layer.getCalendarGridData(model, 0).weeks) {
      for (const day of week) {
        cells.set(
          day.date,
          render(
            'cell',
            'td',
            { key: day.date, date: day.date, gridUnit: 'day', gridMonth: model.visibleMonth },
            grid,
          ),
        )
      }
    }
    const hidden = render('hiddenInput', 'input')
    const end = render('endInput', 'input')
    return { instance, root, prev, next, grid, cells, hidden, end }
  }

  it('renders a group, a grid named by its heading and gridcells with a roving tab stop', async () => {
    const { root, grid, cells } = dayCalendar(dom.layer.calendarPrimitive, {
      defaultValue: '2026-11-12',
    })
    await flush()
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('data-view')).toBe('day')
    expect(grid.getAttribute('role')).toBe('grid')
    expect(grid.getAttribute('aria-label')).toBe('November 2026')
    const selected = cells.get('2026-11-12')!
    expect(selected.getAttribute('role')).toBe('gridcell')
    expect(selected.getAttribute('aria-selected')).toBe('true')
    expect(selected.getAttribute('tabindex')).toBe('0')
    expect(selected.hasAttribute('data-selected')).toBe(true)
    const other = cells.get('2026-11-13')!
    expect(other.getAttribute('aria-selected')).toBe('false')
    expect(other.getAttribute('tabindex')).toBe('-1')
    expect(cells.get('2026-11-07')!.hasAttribute('data-today')).toBe(true)
  })

  it('selects a date on a cell click with reason pointer and mirrors it into the hidden input', async () => {
    const onValueChange = vi.fn()
    const { cells, hidden } = dayCalendar(dom.layer.calendarPrimitive, {
      onValueChange,
      name: 'date',
    })
    await flush()
    expect(hidden.getAttribute('value')).toBe('')
    expect(hidden.getAttribute('type')).toBe('date')
    expect(hidden.getAttribute('name')).toBe('date')
    ;(cells.get('2026-11-20') as HTMLElement).click()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-20')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    await flush()
    expect(hidden.getAttribute('value')).toBe('2026-11-20')
    expect(cells.get('2026-11-20')!.getAttribute('aria-selected')).toBe('true')
  })

  it('does not select while readOnly', async () => {
    const onValueChange = vi.fn()
    const { cells } = dayCalendar(dom.layer.calendarPrimitive, { onValueChange, readOnly: true })
    await flush()
    ;(cells.get('2026-11-20') as HTMLElement).click()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('pages with Next, and Next is aria-disabled and inert at max', async () => {
    const onVisibleMonthChange = vi.fn()
    const { next, grid } = dayCalendar(dom.layer.calendarPrimitive, { onVisibleMonthChange })
    await flush()
    expect(next.getAttribute('aria-label')).toBe('Next month')
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    ;(next as HTMLElement).click()
    expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
    await flush()
    expect(grid.getAttribute('aria-label')).toBe('December 2026')

    const bounded = dayCalendar(dom.layer.calendarPrimitive, {
      max: '2026-11-30',
      onVisibleMonthChange,
    })
    await flush()
    expect(bounded.next.getAttribute('aria-disabled')).toBe('true')
    onVisibleMonthChange.mockClear()
    ;(bounded.next as HTMLElement).click()
    expect(onVisibleMonthChange).not.toHaveBeenCalled()
  })

  it('moves focus to the next day with ArrowRight on the root', async () => {
    const onHighlightChange = vi.fn()
    const { cells } = dayCalendar(dom.layer.calendarPrimitive, {
      defaultValue: '2026-11-12',
      onHighlightChange,
    })
    await flush()
    const from = cells.get('2026-11-12') as HTMLElement
    from.focus()
    expect(document.activeElement).toBe(from)
    from.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(document.activeElement).toBe(cells.get('2026-11-13'))
    expect(onHighlightChange).toHaveBeenLastCalledWith('2026-11-13')
  })

  it('takes the focus of a Cell that is focused before it binds', async () => {
    const onHighlightChange = vi.fn()
    const { instance, render } = create(dom.layer.calendarPrimitive, { onHighlightChange })
    const root = render('root', 'div')
    const grid = render('grid', 'table', { key: 0, offset: 0 }, root)
    await flush()
    const cell = document.createElement('td')
    cell.tabIndex = -1
    grid.append(cell)
    cell.focus()
    expect(document.activeElement).toBe(cell)
    expect(onHighlightChange).not.toHaveBeenCalled()
    const props = { key: '2026-11-20', date: '2026-11-20', gridUnit: 'day', gridMonth: '2026-11' }
    unmounts.push(bindPart(instance as never, 'cell', cell, props))
    await flush()
    expect(onHighlightChange).toHaveBeenCalledWith('2026-11-20')
  })

  it('selects a range with two presses, announces it, and submits start and end', async () => {
    const onValueChange = vi.fn()
    const { instance, cells, hidden, end } = dayCalendar(dom.range.rangeCalendarPrimitive, {
      onValueChange,
      name: 'stay',
    })
    await flush()
    expect(end.isConnected).toBe(true)
    ;(cells.get('2026-11-03') as HTMLElement).click()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(dom.layer.calendarStatus(instance.state, instance.options)).not.toBe('')
    ;(cells.get('2026-11-12') as HTMLElement).click()
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-03', end: '2026-11-12' })
    await flush()
    expect(hidden.getAttribute('name')).toBe('stay-start')
    expect(hidden.getAttribute('value')).toBe('2026-11-03')
    expect(end.getAttribute('name')).toBe('stay-end')
    expect(end.getAttribute('value')).toBe('2026-11-12')
    expect(cells.get('2026-11-08')!.hasAttribute('data-in-range')).toBe(true)
  })

  it('renders no end input outside a range', async () => {
    const { end } = dayCalendar(dom.layer.calendarPrimitive)
    await flush()
    expect(end.isConnected).toBe(false)
  })

  it('shows the month grid of a month calendar and selects a month', async () => {
    const onValueChange = vi.fn()
    const { instance, render } = create(dom.month.monthCalendarPrimitive, { onValueChange })
    const root = render('root', 'div')
    const grid = render('monthGrid', 'table', { key: 0, offset: 0 }, root)
    const days = render('grid', 'table', { key: 1, offset: 0 }, root)
    const model = dom.layer.calendarModel(instance.state, instance.options)
    const cell = render(
      'cell',
      'td',
      { key: '2026-03', month: '2026-03', gridUnit: 'month' },
      grid,
    ) as HTMLElement
    await flush()
    expect(model.view).toBe('month')
    expect(grid.isConnected).toBe(true)
    expect(days.isConnected).toBe(false)
    expect(cell.getAttribute('role')).toBe('gridcell')
    cell.click()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-03')
  })

  it('renders no MonthGrid and no ViewTrigger in a year calendar, with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { render } = create(dom.year.yearCalendarPrimitive, {})
    const root = render('root', 'div')
    const months = render('monthGrid', 'table', { key: 0, offset: 0 }, root)
    const trigger = render('viewTrigger', 'button', {}, root)
    const years = render('yearGrid', 'table', { key: 1, offset: 0 }, root)
    await flush()
    expect(months.isConnected).toBe(false)
    expect(trigger.isConnected).toBe(false)
    expect(years.isConnected).toBe(true)
    expect(warn.mock.calls.some(([message]) => String(message).includes('YearCalendar'))).toBe(true)
  })
})
