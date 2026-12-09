// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('the week primitives in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let calendar: typeof import('../../src/week-calendar')
  let picker: typeof import('../../src/week-picker')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    calendar = await import('../../src/week-calendar')
    picker = await import('../../src/week-picker')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (primitive: unknown, options: Record<string, unknown>) => {
    const instance = k.kernel.createInstance(primitive as never, {
      host: k.testHost.host(),
      options: { locale: 'en-US', today: '2026-11-11', ...options },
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

  /** A WeekCalendar: Previous, Next, the grid with one Row per week. */
  const weekCalendar = (options: Record<string, unknown> = {}) => {
    const { instance, render } = create(calendar.weekCalendarPrimitive, {
      'aria-label': 'Week',
      ...options,
    })
    const root = render('root', 'div')
    const prev = render('prevButton', 'button', {}, root)
    const next = render('nextButton', 'button', {}, root)
    const grid = render('grid', 'table', {}, root)
    const model = calendar.weekCalendarModel(instance.state, instance.options)
    const data = calendar.getWeekCalendarGridData(model)
    const rows = new Map<string, Element>()
    for (const week of data.weeks) {
      const value = week.days[0].date
      rows.set(value, render('row', 'tr', { key: value, value, gridMonth: data.month }, grid))
    }
    return { instance, root, prev, next, grid, rows }
  }

  it('renders a group, a grid and rows with a roving tab stop on the selected week', async () => {
    const { root, grid, rows } = weekCalendar({ defaultValue: '2026-11-11' })
    await flush()
    expect(root.getAttribute('role')).toBe('group')
    expect(grid.getAttribute('role')).toBe('grid')
    expect(grid.getAttribute('aria-label')).toBe('November 2026')
    const selected = rows.get('2026-11-08')!
    expect(selected.getAttribute('aria-selected')).toBe('true')
    expect(selected.getAttribute('tabindex')).toBe('0')
    expect(selected.hasAttribute('data-selected')).toBe(true)
    expect(rows.get('2026-11-01')!.getAttribute('tabindex')).toBe('-1')
  })

  it('chooses a week on a row click with its week in the details', async () => {
    const onValueChange = vi.fn()
    const { rows } = weekCalendar({ onValueChange })
    await flush()
    ;(rows.get('2026-11-15') as HTMLElement).click()
    await flush()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
    expect(onValueChange.mock.calls[0][1].week).toMatchObject({ start: '2026-11-15', week: 47 })
    expect(rows.get('2026-11-15')!.getAttribute('aria-selected')).toBe('true')
  })

  it('pages to the next month with Next and stops at max', async () => {
    const onVisibleMonthChange = vi.fn()
    const { next } = weekCalendar({ max: '2026-12-31', onVisibleMonthChange })
    await flush()
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    ;(next as HTMLElement).click()
    await flush()
    expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
    expect(next.getAttribute('aria-disabled')).toBe('true')
  })

  it('names the WeekPicker Trigger and closes the popup on a pick', async () => {
    const setOpen = vi.fn()
    const onValueChange = vi.fn()
    const { instance, render } = create(picker.weekPickerPrimitive, {
      open: true,
      popover: { getPopup: () => null, setOpen },
      onValueChange,
    })
    const value = render('value', 'span')
    await flush()
    expect(value.hasAttribute('data-placeholder')).toBe(true)
    const trigger = picker.getWeekPickerTriggerAttrs(instance as never, {})
    expect(trigger['data-placeholder']).toBe('')
    ;(instance.api as { pick(value: string, details: object): void }).pick('2026-11-12', {
      reason: 'pointer',
    })
    await flush()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-12')
    expect(setOpen.mock.calls[0][0]).toBe(false)
    expect(value.hasAttribute('data-placeholder')).toBe(false)
  })
})
