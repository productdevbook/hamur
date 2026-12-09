// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const PEOPLE = ['ada', 'grace']

describe('dataTablePrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let dt: typeof import('../../src/data-table-primitive')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    dt = await import('../../src/data-table-primitive')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (
    instance: any,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part.element
  }

  /** A Root with a Caption, a Header row of sortable ColumnHeaders and one body Row per value. */
  function dataTable(options: Record<string, unknown> = {}, { checkboxes = false } = {}) {
    const instance = k.kernel.createInstance(dt.dataTablePrimitive, {
      host: k.testHost.host(),
      options,
    })
    const root = render(instance, 'root', 'table')
    render(instance, 'caption', 'caption', { key: 'caption' }, root).textContent = 'People'
    const thead = render(instance, 'header', 'thead', { key: 'head' }, root)
    const headRow = { key: 'head-row', section: 'header', value: undefined } as const
    const tr = render(instance, 'row', 'tr', { ...headRow }, thead)
    const row = { ...headRow, disabled: false, selectable: true }
    const triggers: Record<string, HTMLElement> = {}
    for (const column of ['name', 'role']) {
      const th = render(instance, 'columnHeader', 'th', { key: column, row, column }, tr)
      const header = { key: column, column }
      triggers[column] = render(
        instance,
        'sortTrigger',
        'button',
        { key: `t-${column}`, header },
        th,
      )
      triggers[column].textContent = column
    }
    const tbody = render(instance, 'body', 'tbody', { key: 'body' }, root)
    const rows: Record<string, HTMLElement> = {}
    const checks: Record<string, HTMLElement> = {}
    for (const value of PEOPLE) {
      const part = {
        key: value,
        section: 'body',
        value,
        disabled: false,
        selectable: true,
      } as const
      rows[value] = render(instance, 'row', 'tr', { key: value, section: 'body', value }, tbody)
      if (checkboxes) {
        const td = render(instance, 'cell', 'td', { key: `c-${value}`, row: part }, rows[value])
        checks[value] = render(
          instance,
          'rowCheckbox',
          'span',
          { key: `x-${value}`, row: part },
          td,
        )
      }
      render(
        instance,
        'rowHeader',
        'th',
        { key: `h-${value}`, row: part },
        rows[value],
      ).textContent = value
      render(instance, 'cell', 'td', { key: `r-${value}`, row: part }, rows[value])
    }
    // A renderer's commit: the parts bound after the first of a task are raised here.
    instance.api.sync()
    return { instance, root, triggers, rows, checks }
  }

  it('renders a native table named by its Caption', () => {
    const { root, rows } = dataTable()
    expect(root.getAttribute('role')).toBe('table')
    expect(root.getAttribute('aria-labelledby')).toBe(
      document.querySelector('caption')!.getAttribute('id'),
    )
    expect(rows.ada.getAttribute('role')).toBe('row')
    expect(rows.ada.querySelector('th')!.getAttribute('role')).toBe('rowheader')
    expect(rows.ada.querySelector('td')!.getAttribute('role')).toBe('cell')
    expect(rows.ada.querySelector('td')!.hasAttribute('tabindex')).toBe(false)
  })

  it('makes the first body cell the one tab stop of a grid', () => {
    const { root, rows } = dataTable({ grid: true })
    expect(root.getAttribute('role')).toBe('grid')
    const stops = [...root.querySelectorAll('th[tabindex="0"], td[tabindex="0"]')]
    expect(stops).toEqual([rows.ada.querySelector('th')])
    expect(rows.grace.querySelector('td')!.getAttribute('role')).toBe('gridcell')
    expect(rows.grace.querySelector('td')!.getAttribute('tabindex')).toBe('-1')
  })

  it('reports the next sort from a SortTrigger and marks its ColumnHeader', () => {
    const onSortChange = vi.fn()
    const { triggers } = dataTable({ onSortChange })
    const header = triggers.name.parentElement!
    expect(header.getAttribute('data-sortable')).toBe('')
    expect(header.hasAttribute('aria-sort')).toBe(false)
    triggers.name.click()
    expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'ascending' })
    expect(onSortChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(header.getAttribute('aria-sort')).toBe('ascending')
    expect(triggers.name.getAttribute('data-sort-direction')).toBe('ascending')
    triggers.name.click()
    expect(header.getAttribute('aria-sort')).toBe('descending')
  })

  it('selects a row with its RowCheckbox, which the row header names', () => {
    const onValueChange = vi.fn()
    const { rows, checks } = dataTable(
      { selectable: true, multiple: true, onValueChange },
      { checkboxes: true },
    )
    const header = rows.ada.querySelector('th')!
    expect(checks.ada.getAttribute('aria-labelledby')).toBe(`${checks.ada.id} ${header.id}`)
    expect(checks.ada.getAttribute('aria-checked')).toBe('false')
    checks.ada.click()
    expect(onValueChange.mock.calls[0][0]).toEqual(['ada'])
    expect(checks.ada.getAttribute('aria-checked')).toBe('true')
    expect(rows.ada.getAttribute('data-selected')).toBe('')
    expect(rows.grace.hasAttribute('data-selected')).toBe(false)
  })

  it('shows the Empty row once the mounted body has no rows', () => {
    const instance = k.kernel.createInstance(dt.dataTablePrimitive, {
      host: k.testHost.host(),
      options: {},
    })
    expect(dt.isDataTableEmpty(instance.state as never, instance.options as never)).toBe(false)
    const root = render(instance, 'root', 'table', { 'aria-label': 'People' })
    const tbody = render(instance, 'body', 'tbody', { key: 'body' }, root)
    render(instance, 'empty', 'tr', { key: 'empty' }, tbody)
    expect(root.getAttribute('data-empty')).toBe('')
    expect(tbody.querySelector('tr')!.getAttribute('role')).toBe('row')
  })

  it('holds a disabled table: its SortTriggers ignore presses', () => {
    const onSortChange = vi.fn()
    const { root, triggers } = dataTable({ disabled: true, onSortChange })
    expect(root.getAttribute('data-disabled')).toBe('')
    expect(triggers.name.hasAttribute('disabled')).toBe(true)
    triggers.name.click()
    expect(onSortChange).not.toHaveBeenCalled()
  })
})
