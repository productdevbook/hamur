// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )

describe('the calendar heatmap primitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let heatmap: typeof import('../../src/calendar-heatmap')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    heatmap = await import('../../src/calendar-heatmap')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  /** A heatmap of March 2026 with every part, rendered from its grid data. */
  const render = (options: Record<string, unknown> = {}, parts: { caption?: boolean } = {}) => {
    const given = {
      today: '2026-03-10',
      start: '2026-03-01',
      end: '2026-03-31',
      data: { '2026-03-02': 10, '2026-03-03': 1, '2026-03-10': 4 },
      ...options,
    }
    const instance = k.kernel.createInstance(heatmap.calendarHeatmapPrimitive as never, {
      host: k.testHost.host(),
      options: given,
    })
    const part = (slot: string, tag: string, props: Record<string, unknown> = {}, parent?: Element) => {
      const mounted = mount(instance as never, slot, { tag, props, container: () => parent })
      unmounts.push(mounted.unmount)
      return mounted.element
    }
    const root = part('root', 'div')
    const grid = part('grid', 'table', {}, root)
    const caption = parts.caption ? part('caption', 'caption', {}, grid) : null
    const data = heatmap.getCalendarHeatmapGridData(instance.state, instance.options)
    const body = part('gridBody', 'tbody', {}, grid)
    const cells = new Map<string, HTMLElement>()
    for (const row of data.rows) {
      const tr = part('gridRow', 'tr', { key: row.key }, body)
      for (const day of row.days) {
        cells.set(day.date, part('cell', 'td', { key: day.date, date: day.date }, tr) as HTMLElement)
      }
    }
    const legend = part('legend', 'div', {}, root)
    const items = Array.from({ length: 5 }, (_, level) =>
      part('legendItem', 'span', { key: level, level, id: `legend-${level}` }, legend),
    )
    const active = part('activeDay', 'div', {}, root)
    const status = part('status', 'span', {}, root)
    return { instance, given, root, grid, caption, cells, items, active, status, data }
  }

  it('renders a grid of gridcells with one tab stop on today and the day as the name', async () => {
    const { root, grid, cells } = render()
    await flush()
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.getAttribute('data-selection-mode')).toBe('none')
    expect(grid.getAttribute('role')).toBe('grid')
    expect(grid.getAttribute('aria-label')).toBe('Activity, March 1 – 31, 2026')
    expect(grid.hasAttribute('aria-multiselectable')).toBe(false)
    const tabStops = [...cells.values()].filter((cell) => cell.getAttribute('tabindex') === '0')
    expect(tabStops.map((cell) => cell.dataset.date)).toEqual(['2026-03-10'])
    const today = cells.get('2026-03-10')!
    expect(today.getAttribute('role')).toBe('gridcell')
    expect(today.getAttribute('aria-label')).toBe('4 on Tuesday, March 10, 2026, today')
    expect(today.getAttribute('aria-current')).toBe('date')
    expect(today.getAttribute('data-level')).toBe('2')
    expect(today.hasAttribute('aria-selected')).toBe(false)
    expect(cells.get('2026-04-01')!.hasAttribute('data-padding')).toBe(true)
    expect(cells.get('2026-04-01')!.hasAttribute('tabindex')).toBe(false)
  })

  it('names the grid by its Caption while one is bound', async () => {
    const { grid, caption } = render({}, { caption: true })
    await flush()
    expect(grid.getAttribute('aria-labelledby')).toBe(caption!.id)
    expect(grid.hasAttribute('aria-label')).toBe(false)
  })

  it('describes a day by the legend item of its level once the items are bound', async () => {
    const { cells, items } = render()
    await flush()
    expect(cells.get('2026-03-02')!.getAttribute('aria-describedby')).toBe(items[4].id)
    expect(cells.get('2026-03-05')!.getAttribute('aria-describedby')).toBe(items[0].id)
    expect(cells.get('2026-04-01')!.hasAttribute('aria-describedby')).toBe(false)
    expect(items[2].getAttribute('data-level')).toBe('2')
  })

  it('moves a day with Down and a week with Right in the horizontal grid', async () => {
    const { cells } = render()
    await flush()
    cells.get('2026-03-10')!.focus()
    await flush()
    key(cells.get('2026-03-10')!, 'ArrowDown')
    await flush()
    expect(document.activeElement).toBe(cells.get('2026-03-11'))
    key(cells.get('2026-03-11')!, 'ArrowRight')
    await flush()
    expect(document.activeElement).toBe(cells.get('2026-03-18'))
    expect(cells.get('2026-03-18')!.getAttribute('tabindex')).toBe('0')
    expect(cells.get('2026-03-10')!.getAttribute('tabindex')).toBe('-1')
    key(cells.get('2026-03-18')!, 'End', { ctrlKey: true })
    await flush()
    expect(document.activeElement).toBe(cells.get('2026-03-31'))
  })

  it('keeps arrows inside the range', async () => {
    const { cells } = render()
    await flush()
    cells.get('2026-03-31')!.focus()
    key(cells.get('2026-03-31')!, 'ArrowRight')
    await flush()
    expect(document.activeElement).toBe(cells.get('2026-03-31'))
  })

  it('reports focus changes and shows the focused day in ActiveDay', async () => {
    const onHighlightChange = vi.fn()
    const { cells, active, grid } = render({ onHighlightChange })
    await flush()
    expect(active.hasAttribute('data-empty')).toBe(true)
    cells.get('2026-03-02')!.focus()
    await flush()
    expect(onHighlightChange).toHaveBeenLastCalledWith('2026-03-02')
    expect(active.hasAttribute('data-empty')).toBe(false)
    expect(active.getAttribute('aria-hidden')).toBe('true')
    expect(cells.get('2026-03-02')!.hasAttribute('data-highlighted')).toBe(true)
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    grid.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
    await flush()
    expect(onHighlightChange).toHaveBeenLastCalledWith(null)
  })

  it('selects a day on click and Enter in single mode, with cancelable details', async () => {
    const onValueChange = vi.fn()
    const { cells } = render({ selectionMode: 'single', onValueChange })
    await flush()
    expect(cells.get('2026-03-05')!.getAttribute('aria-selected')).toBe('false')
    cells.get('2026-03-05')!.click()
    await flush()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-03-05')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(cells.get('2026-03-05')!.getAttribute('aria-selected')).toBe('true')
    expect(cells.get('2026-03-05')!.getAttribute('aria-label')).toBe(
      'No data on Thursday, March 5, 2026, selected',
    )
    cells.get('2026-03-06')!.focus()
    key(cells.get('2026-03-06')!, 'Enter')
    await flush()
    expect(onValueChange.mock.calls[1][0]).toBe('2026-03-06')
    expect(onValueChange.mock.calls[1][1].reason).toBe('keyboard')
  })

  it('keeps the value when the change is canceled', async () => {
    const { cells } = render({
      selectionMode: 'single',
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    await flush()
    cells.get('2026-03-05')!.click()
    await flush()
    expect(cells.get('2026-03-05')!.getAttribute('aria-selected')).toBe('false')
  })

  it('selects a range in two presses, announces it, and Escape cancels a pending one', async () => {
    const onValueChange = vi.fn()
    const { grid, cells, status } = render({ selectionMode: 'range', onValueChange })
    await flush()
    expect(grid.getAttribute('aria-multiselectable')).toBe('true')
    expect(status.getAttribute('role')).toBe('status')
    cells.get('2026-03-03')!.click()
    await flush()
    expect(onValueChange).not.toHaveBeenCalled()
    key(cells.get('2026-03-03')!, 'Escape')
    await flush()
    cells.get('2026-03-03')!.click()
    cells.get('2026-03-06')!.click()
    await flush()
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-03-03', end: '2026-03-06' })
    expect(cells.get('2026-03-04')!.hasAttribute('data-in-range')).toBe(true)
    expect(cells.get('2026-03-06')!.hasAttribute('data-range-end')).toBe(true)
  })

  it('announces the range start, the commit and the cancel in the status text', async () => {
    const { instance, cells } = render({ selectionMode: 'range' })
    await flush()
    const status = () => heatmap.calendarHeatmapStatus(instance.state, instance.options)
    cells.get('2026-03-03')!.click()
    await flush()
    expect(status()).toMatch(/March 3, 2026/)
    key(cells.get('2026-03-03')!, 'Escape')
    await flush()
    expect(status()).not.toMatch(/March 3, 2026/)
    expect(status()).not.toBe('')
  })

  it('renders no status region without range selection', async () => {
    const { status } = render({ selectionMode: 'single' })
    await flush()
    expect(status.isConnected).toBe(false)
  })

  it('moves the tab stop with highlightedDate', async () => {
    const { instance, given, cells } = render({ highlightedDate: '2026-03-20' })
    await flush()
    expect(cells.get('2026-03-20')!.getAttribute('tabindex')).toBe('0')
    instance.update({ ...given, highlightedDate: '2026-03-25' } as never)
    await flush()
    expect(cells.get('2026-03-25')!.getAttribute('tabindex')).toBe('0')
  })

  it('renders no weeks before today is known without an end', async () => {
    const instance = k.kernel.createInstance(heatmap.calendarHeatmapPrimitive as never, {
      host: k.testHost.host(),
      options: {},
    })
    const data = heatmap.getCalendarHeatmapGridData(instance.state, instance.options)
    expect(data.weeks).toEqual([])
    expect(heatmap.getCalendarHeatmapState(instance.state, instance.options)).toMatchObject({
      start: null,
      end: null,
    })
  })

  it('warns about invalid data, an inverted range and an out-of-range getLevel', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render({ data: { nope: 1, '2026-03-02': 3 }, getLevel: () => 9 })
    await flush()
    expect(warn.mock.calls.some(([message]) => String(message).includes('"nope"'))).toBe(true)
    expect(warn.mock.calls.some(([message]) => String(message).includes('returned 9 for 3'))).toBe(
      true,
    )
    const instance = k.kernel.createInstance(heatmap.calendarHeatmapPrimitive as never, {
      host: k.testHost.host(),
      options: { start: '2026-04-01', end: '2026-03-01' },
    })
    heatmap.getCalendarHeatmapGridData(instance.state, instance.options)
    expect(warn.mock.calls.some(([message]) => String(message).includes('after its `end`'))).toBe(
      true,
    )
  })
})
