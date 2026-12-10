import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DataTable } from '../src/data-table'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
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
  await new Promise((resolve) => setTimeout(resolve, 0))
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')

interface Person {
  id: string
  name: string
  age: number
}
const PEOPLE: Person[] = [
  { id: 'a', name: 'Alpha', age: 30 },
  { id: 'b', name: 'Beta', age: 20 },
  { id: 'c', name: 'Gamma', age: 40 },
]

const head = (checkbox = false) =>
  h(DataTable.Header, { 'data-testid': 'header' }, () =>
    h(DataTable.Row, { 'data-testid': 'head-row' }, () => [
      checkbox
        ? h(DataTable.ColumnHeader, { 'data-testid': 'select-header' }, () =>
            h(DataTable.SelectAllCheckbox, { 'data-testid': 'select-all' }, () =>
              h(DataTable.CheckboxIndicator, { 'data-testid': 'select-all-indicator' }, () => 'v'),
            ),
          )
        : null,
      h(DataTable.ColumnHeader, { column: 'name', 'data-testid': 'col-name' }, () => [
        h(DataTable.SortTrigger, { 'data-testid': 'sort-name' }, () => 'Name'),
        h(DataTable.SortIndicator, { 'data-testid': 'sort-indicator' }, () => '^'),
      ]),
      h(DataTable.ColumnHeader, { column: 'age', 'data-testid': 'col-age' }, () => [
        h(DataTable.SortTrigger, { 'data-testid': 'sort-age' }, () => 'Age'),
      ]),
    ]),
  )

const body = (
  people: Person[] = PEOPLE,
  rowProps: Record<string, Record<string, unknown>> = {},
  checkbox = false,
) =>
  h(DataTable.Body, { 'data-testid': 'body' }, () => [
    ...people.map((person) =>
      h(
        DataTable.Row,
        {
          key: person.id,
          value: person.id,
          'data-testid': `row-${person.id}`,
          ...rowProps[person.id],
        },
        () => [
          checkbox
            ? h(DataTable.Cell, { 'data-testid': `check-cell-${person.id}` }, () =>
                h(DataTable.RowCheckbox, { 'data-testid': `check-${person.id}` }, () =>
                  h(DataTable.CheckboxIndicator, { 'data-testid': `tick-${person.id}` }, () => 'v'),
                ),
              )
            : null,
          h(DataTable.RowHeader, { 'data-testid': `name-${person.id}` }, () => person.name),
          h(DataTable.Cell, { 'data-testid': `age-${person.id}` }, () => String(person.age)),
        ],
      ),
    ),
    h(DataTable.Empty, { 'data-testid': 'empty' }, () =>
      h(DataTable.Cell, { colSpan: 3, 'data-testid': 'empty-cell' }, () => 'No people'),
    ),
  ])

const table = (
  props: Record<string, unknown> = {},
  options: {
    people?: Person[]
    rowProps?: Record<string, Record<string, unknown>>
    checkbox?: boolean
    footer?: boolean
  } = {},
) =>
  h(
    DataTable.Root,
    { 'aria-label': 'People', 'data-testid': 'root', ...props },
    {
      default: () => [
        head(options.checkbox),
        body(options.people, options.rowProps, options.checkbox),
        options.footer
          ? h(DataTable.Footer, { 'data-testid': 'footer' }, () =>
              h(DataTable.Row, { 'data-testid': 'foot-row' }, () =>
                h(DataTable.Cell, { 'data-testid': 'foot-cell' }, () => 'Total'),
              ),
            )
          : null,
      ],
    },
  )

const serverRender = () =>
  h('div', [
    table(
      {
        selectable: true,
        multiple: true,
        grid: true,
        defaultValue: ['b'],
        defaultSort: { column: 'name', direction: 'ascending' },
      },
      { checkbox: true },
    ),
  ])

describe('DataTable: the idioms of the Data Table before the primitive', () => {
  it('renders a table with row groups, rows, headers and cells, and the status region after the Root', async () => {
    const container = mount(() => table({}, { footer: true }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('TABLE')
    expect(root.getAttribute('role')).toBe('table')
    expect(root.getAttribute('aria-label')).toBe('People')
    expect(root.hasAttribute('data-grid')).toBe(false)
    expect(root.hasAttribute('data-empty')).toBe(false)
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(byId(container, 'header').tagName).toBe('THEAD')
    expect(byId(container, 'header').getAttribute('role')).toBe('rowgroup')
    expect(byId(container, 'body').tagName).toBe('TBODY')
    expect(byId(container, 'footer').tagName).toBe('TFOOT')
    expect(byId(container, 'footer').getAttribute('role')).toBe('rowgroup')
    expect(byId(container, 'row-a').tagName).toBe('TR')
    expect(byId(container, 'row-a').getAttribute('role')).toBe('row')
    expect(byId(container, 'row-a').hasAttribute('aria-selected')).toBe(false)
    expect(byId(container, 'col-name').tagName).toBe('TH')
    expect(byId(container, 'col-name').getAttribute('role')).toBe('columnheader')
    expect(byId(container, 'name-a').tagName).toBe('TH')
    expect(byId(container, 'name-a').getAttribute('role')).toBe('rowheader')
    expect(byId(container, 'name-a').id).toMatch(/^base-ui-/)
    expect(byId(container, 'age-a').tagName).toBe('TD')
    expect(byId(container, 'age-a').getAttribute('role')).toBe('cell')
    expect(byId(container, 'age-a').hasAttribute('tabindex')).toBe(false)
    expect(byId(container, 'empty')).toBeNull()
    expect(byId(container, 'sort-indicator').getAttribute('aria-hidden')).toBe('true')
  })

  it('exposes the Root, a Row and a Cell as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const rowRef = ref<{ $el: Element } | null>(null)
    const cellRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(DataTable.Root, { ref: rootRef, 'aria-label': 'x', 'data-testid': 'root' }, () =>
        h(DataTable.Body, null, () =>
          h(DataTable.Row, { ref: rowRef, value: 'a', 'data-testid': 'row' }, () =>
            h(DataTable.Cell, { ref: cellRef, 'data-testid': 'cell' }, () => 'x'),
          ),
        ),
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
    expect(rowRef.value!.$el).toBe(byId(container, 'row'))
    expect(cellRef.value!.$el).toBe(byId(container, 'cell'))
  })

  it('names the table with its Caption unless the Root has a name of its own', async () => {
    const container = mount(() =>
      h(DataTable.Root, { 'data-testid': 'root' }, () => [
        h(DataTable.Caption, { 'data-testid': 'caption' }, () => 'People'),
        h(DataTable.Body, null, () => h(DataTable.Row, { value: 'a' })),
      ]),
    )
    await settle()
    const caption = byId(container, 'caption')
    expect(caption.tagName).toBe('CAPTION')
    expect(caption.getAttribute('role')).toBe('caption')
    expect(caption.id).toMatch(/^base-ui-/)
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toBe(caption.id)

    const named = mount(() =>
      h(DataTable.Root, { 'aria-label': 'Own', 'data-testid': 'root' }, () => [
        h(DataTable.Caption, null, () => 'People'),
        h(DataTable.Body, null, () => h(DataTable.Row, { value: 'a' })),
      ]),
    )
    await settle()
    expect(byId(named, 'root').hasAttribute('aria-labelledby')).toBe(false)
    const labelled = mount(() =>
      h(DataTable.Root, { 'aria-labelledby': 'other', 'data-testid': 'root' }, () => [
        h(DataTable.Caption, null, () => 'People'),
        h(DataTable.Body, null, () => h(DataTable.Row, { value: 'a' })),
      ]),
    )
    await settle()
    expect(byId(labelled, 'root').getAttribute('aria-labelledby')).toBe('other')
  })

  it('sorts on a press of a SortTrigger: sortChange then update:sort, the cycle and aria-sort', async () => {
    const onSortChange = vi.fn()
    const onUpdate = vi.fn()
    const container = mount(() => table({ onSortChange, 'onUpdate:sort': onUpdate }))
    await settle()
    const trigger = byId(container, 'sort-name')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(byId(container, 'col-name').hasAttribute('aria-sort')).toBe(false)
    expect(byId(container, 'col-name').hasAttribute('data-sortable')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-sorted')).toBe(false)
    await press(trigger)
    expect(onSortChange).toHaveBeenCalledTimes(1)
    expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'ascending' })
    expect(onSortChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onUpdate).toHaveBeenCalledWith({ column: 'name', direction: 'ascending' })
    expect(byId(container, 'col-name').getAttribute('aria-sort')).toBe('ascending')
    expect(byId(container, 'col-name').getAttribute('data-sort-direction')).toBe('ascending')
    expect(trigger.getAttribute('data-sort-direction')).toBe('ascending')
    expect(byId(container, 'sort-indicator').getAttribute('data-sort-direction')).toBe('ascending')
    expect(byId(container, 'root').hasAttribute('data-sorted')).toBe(true)
    expect(byId(container, 'col-age').hasAttribute('aria-sort')).toBe(false)
    await press(trigger)
    expect(onSortChange.mock.calls[1][0]).toEqual({ column: 'name', direction: 'descending' })
    expect(byId(container, 'col-name').getAttribute('aria-sort')).toBe('descending')
    await press(trigger)
    expect(onSortChange.mock.calls[2][0]).toBeNull()
    expect(byId(container, 'col-name').hasAttribute('aria-sort')).toBe(false)
    await press(byId(container, 'sort-age'))
    expect(onSortChange.mock.calls[3][0]).toEqual({ column: 'age', direction: 'ascending' })
  })

  it('follows a controlled sort, a v-model:sort and a canceled sort change, and firstDirection', async () => {
    const sort = ref<{ column: string; direction: 'ascending' | 'descending' } | null>({
      column: 'age',
      direction: 'descending',
    })
    const container = mount(() =>
      table({
        sort: sort.value,
        onSortChange: (next: typeof sort.value) => {
          sort.value = next
        },
      }),
    )
    await settle()
    expect(byId(container, 'col-age').getAttribute('aria-sort')).toBe('descending')
    sort.value = { column: 'name', direction: 'ascending' }
    await settle()
    expect(byId(container, 'col-name').getAttribute('aria-sort')).toBe('ascending')
    expect(byId(container, 'col-age').hasAttribute('aria-sort')).toBe(false)
    await press(byId(container, 'sort-age'))
    expect(sort.value).toEqual({ column: 'age', direction: 'ascending' })

    const canceled = mount(() =>
      table({ onSortChange: (_: unknown, details: { cancel(): void }) => details.cancel() }),
    )
    await settle()
    await press(byId(canceled, 'sort-name'))
    expect(byId(canceled, 'col-name').hasAttribute('aria-sort')).toBe(false)

    const first = mount(() =>
      h(DataTable.Root, { 'aria-label': 'x', defaultSort: null }, () => [
        h(DataTable.Header, null, () =>
          h(DataTable.Row, null, () =>
            h(DataTable.ColumnHeader, { column: 'n', 'data-testid': 'col' }, () =>
              h(DataTable.SortTrigger, { firstDirection: 'descending', 'data-testid': 'trigger' }),
            ),
          ),
        ),
      ]),
    )
    await settle()
    await press(byId(first, 'trigger'))
    expect(byId(first, 'col').getAttribute('aria-sort')).toBe('descending')
  })

  it('alternates the two directions with allowUnsorted false', async () => {
    const container = mount(() => table({ allowUnsorted: false }))
    await settle()
    const trigger = byId(container, 'sort-name')
    await press(trigger)
    await press(trigger)
    await press(trigger)
    expect(byId(container, 'col-name').getAttribute('aria-sort')).toBe('ascending')
  })

  it('selects rows with a RowCheckbox: valueChange then update:value with the pointer reason', async () => {
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    const container = mount(() =>
      table(
        { selectable: true, multiple: true, onValueChange, 'onUpdate:value': onUpdate },
        { checkbox: true },
      ),
    )
    await settle()
    const check = byId(container, 'check-a')
    expect(check.tagName).toBe('SPAN')
    expect(check.getAttribute('role')).toBe('checkbox')
    expect(check.getAttribute('aria-checked')).toBe('false')
    expect(check.getAttribute('aria-label')).toBe('Select')
    expect(check.getAttribute('aria-labelledby')).toBe(
      `${check.id} ${byId(container, 'name-a').id}`,
    )
    expect(check.getAttribute('tabindex')).toBe('0')
    expect(check.hasAttribute('data-unchecked')).toBe(true)
    expect(byId(container, 'tick-a')).toBeNull()
    await press(check)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['a'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(onUpdate).toHaveBeenCalledWith(['a'])
    expect(check.getAttribute('aria-checked')).toBe('true')
    expect(check.hasAttribute('data-checked')).toBe(true)
    expect(byId(container, 'row-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'name-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'tick-a').textContent).toBe('v')
    expect(byId(container, 'select-all').getAttribute('aria-checked')).toBe('mixed')
    expect(byId(container, 'select-all').hasAttribute('data-indeterminate')).toBe(true)
    expect(byId(container, 'select-all').getAttribute('aria-label')).toBe('Select all')
    await press(byId(container, 'check-b'))
    expect(onValueChange.mock.calls[1][0]).toEqual(['a', 'b'])
    await press(byId(container, 'check-b'))
    expect(onValueChange.mock.calls[2][0]).toEqual(['a'])
    await key(byId(container, 'check-c'), ' ')
    expect(onValueChange.mock.calls[3][0]).toEqual(['a', 'c'])
    expect(onValueChange.mock.calls[3][1].reason).toBe('keyboard')
  })

  it('selects every row with the SelectAllCheckbox and clears them when all are selected', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      table({ selectable: true, multiple: true, onValueChange }, { checkbox: true }),
    )
    await settle()
    const all = byId(container, 'select-all')
    await press(all)
    expect(onValueChange.mock.calls[0][0]).toEqual(['a', 'b', 'c'])
    expect(all.getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'select-all-indicator')).not.toBeNull()
    await press(all)
    expect(onValueChange.mock.calls[1][0]).toEqual([])
    expect(all.getAttribute('aria-checked')).toBe('false')
    await vi.waitFor(() => expect(byId(container, 'select-all-indicator')).toBeNull())
  })

  it('follows a v-model:value, keeps a controlled value and refuses a canceled change', async () => {
    const value = ref<string[]>(['b'])
    const container = mount(() =>
      table(
        {
          selectable: true,
          multiple: true,
          value: value.value,
          onValueChange: (next: string[]) => {
            value.value = next
          },
        },
        { checkbox: true },
      ),
    )
    await settle()
    expect(byId(container, 'row-b').hasAttribute('data-selected')).toBe(true)
    await press(byId(container, 'check-a'))
    expect(value.value).toEqual(['b', 'a'])
    value.value = ['c']
    await settle()
    expect(byId(container, 'row-b').hasAttribute('data-selected')).toBe(false)
    expect(byId(container, 'row-c').hasAttribute('data-selected')).toBe(true)

    const canceled = mount(() =>
      table(
        {
          selectable: true,
          multiple: true,
          onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        },
        { checkbox: true },
      ),
    )
    await settle()
    await press(byId(canceled, 'check-a'))
    expect(byId(canceled, 'row-a').hasAttribute('data-selected')).toBe(false)
  })

  it('selects one row with a press when selectOnPress, in a single selection, and compares with isRowEqualToValue', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      table(
        {
          selectable: true,
          selectOnPress: true,
          defaultValue: { id: 'b' },
          isRowEqualToValue: (row: { id: string }, value: { id: string }) => row.id === value.id,
          onValueChange,
        },
        {
          people: PEOPLE,
          rowProps: {
            a: { value: { id: 'a' } },
            b: { value: { id: 'b' } },
            c: { value: { id: 'c' } },
          },
        },
      ),
    )
    await settle()
    expect(byId(container, 'row-b').hasAttribute('data-selected')).toBe(true)
    await press(byId(container, 'age-a'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ id: 'a' })
    expect(byId(container, 'row-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'row-b').hasAttribute('data-selected')).toBe(false)
  })

  it('keeps the last row with disallowEmptySelection, and a Row takes its own selectable', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      table(
        {
          selectable: true,
          multiple: true,
          disallowEmptySelection: true,
          defaultValue: ['a'],
          onValueChange,
        },
        { checkbox: true, rowProps: { c: { selectable: false } } },
      ),
    )
    await settle()
    await press(byId(container, 'check-a'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId(container, 'row-a').hasAttribute('data-selected')).toBe(true)
    await press(byId(container, 'check-c'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('makes a grid of cells with one tab stop that the arrow keys move', async () => {
    const container = mount(() => table({ grid: true }))
    await settle()
    const root = byId(container, 'root')
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.hasAttribute('data-grid')).toBe(true)
    expect(byId(container, 'age-a').getAttribute('role')).toBe('gridcell')
    const cells = [...container.querySelectorAll('th, td')].filter(
      (cell) => cell.getAttribute('tabindex') != null,
    )
    expect(cells.length).toBeGreaterThan(0)
    const stops = cells.filter((cell) => cell.getAttribute('tabindex') === '0')
    expect(stops).toHaveLength(1)
    const start = stops[0] as HTMLElement
    start.focus()
    await key(start, 'ArrowRight')
    const next = document.activeElement as HTMLElement
    expect(next).not.toBe(start)
    expect(next.tagName).toMatch(/^T[DH]$/)
    await settle()
    expect(next.getAttribute('tabindex')).toBe('0')
    expect(start.getAttribute('tabindex')).toBe('-1')
    expect(next.hasAttribute('data-highlighted')).toBe(true)
    expect(next.closest('tr')!.hasAttribute('data-highlighted')).toBe(true)
  })

  it('sets the grid attributes: aria-selected, aria-disabled, aria-multiselectable and the disabled Root', async () => {
    const container = mount(() =>
      table(
        { grid: true, selectable: true, multiple: true, defaultValue: ['a'] },
        {
          rowProps: { b: { disabled: true } },
        },
      ),
    )
    await settle()
    expect(byId(container, 'root').getAttribute('aria-multiselectable')).toBe('true')
    expect(byId(container, 'row-a').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'row-c').getAttribute('aria-selected')).toBe('false')
    expect(byId(container, 'row-b').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'row-b').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'name-b').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'row-a').getAttribute('aria-labelledby')).toBe(
      byId(container, 'name-a').id,
    )

    const off = mount(() =>
      table(
        { grid: true, disabled: true, multiple: true, selectable: true },
        { checkbox: true, people: PEOPLE },
      ),
    )
    await settle()
    expect(byId(off, 'root').getAttribute('aria-disabled')).toBe('true')
    expect(byId(off, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(off, 'sort-name').hasAttribute('data-disabled')).toBe(true)
    expect(byId(off, 'select-all').getAttribute('aria-disabled')).toBe('true')
  })

  it('activates a row of a grid with Enter and reports the action listener', async () => {
    const onAction = vi.fn()
    const container = mount(() => table({ grid: true }, { rowProps: { a: { onAction } } }))
    await settle()
    const cell = byId(container, 'age-a')
    cell.focus()
    await key(cell, 'Enter')
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].event).toBeInstanceOf(Event)
  })

  it('shows the Empty row only while the body has no rows', async () => {
    const people = ref<Person[]>([])
    const container = mount(() => table({}, { people: people.value }))
    await settle()
    expect(byId(container, 'empty').tagName).toBe('TR')
    expect(byId(container, 'empty').getAttribute('role')).toBe('row')
    expect(byId(container, 'empty-cell')).not.toBeNull()
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
    people.value = PEOPLE
    await settle()
    expect(byId(container, 'empty')).toBeNull()
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(false)
  })

  it('writes aria-colcount and aria-colindex from columnCount and columnIndex', async () => {
    const container = mount(() =>
      h(DataTable.Root, { 'aria-label': 'x', columnCount: 5, 'data-testid': 'root' }, () =>
        h(DataTable.Body, null, () =>
          h(DataTable.Row, { value: 'a' }, () => [
            h(DataTable.RowHeader, { columnIndex: 0, 'data-testid': 'h' }, () => 'A'),
            h(DataTable.Cell, { columnIndex: 3, 'data-testid': 'c' }, () => 'B'),
          ]),
        ),
      ),
    )
    await settle()
    expect(byId(container, 'root').getAttribute('aria-colcount')).toBe('5')
    expect(byId(container, 'h').getAttribute('aria-colindex')).toBe('1')
    expect(byId(container, 'c').getAttribute('aria-colindex')).toBe('4')
  })

  it('numbers the rows of a virtualized table from rows and each Row index', async () => {
    const container = mount(() =>
      h(
        DataTable.Root,
        { 'aria-label': 'x', virtualized: true, rows: ['a', 'b', 'c', 'd'], 'data-testid': 'root' },
        () =>
          h(DataTable.Body, null, () =>
            h(DataTable.Row, { value: 'c', index: 2, 'data-testid': 'row' }, () =>
              h(DataTable.Cell, null, () => 'C'),
            ),
          ),
      ),
    )
    await settle()
    expect(byId(container, 'root').getAttribute('aria-rowcount')).toBe('4')
    expect(byId(container, 'row').getAttribute('aria-rowindex')).toBe('3')
  })

  it('takes labels for the checkboxes and the status region', async () => {
    const container = mount(() =>
      table(
        {
          selectable: true,
          multiple: true,
          labels: { selectRow: 'Pick', selectAll: 'Pick all' },
        },
        { checkbox: true },
      ),
    )
    await settle()
    expect(byId(container, 'check-a').getAttribute('aria-label')).toBe('Pick')
    expect(byId(container, 'select-all').getAttribute('aria-label')).toBe('Pick all')
  })

  it('takes class, className, style and render on the parts, given their state', async () => {
    const container = mount(() =>
      h(
        DataTable.Root,
        {
          'aria-label': 'x',
          className: (state: { empty: boolean }) => (state.empty ? 'empty' : 'full'),
          style: (state: { selectable: boolean }) => ({ color: state.selectable ? 'red' : 'blue' }),
          'data-testid': 'root',
        } as never,
        () =>
          h(DataTable.Body, null, () => [
            h(
              DataTable.Row,
              {
                value: 'a',
                className: (state: { selected: boolean }) => (state.selected ? 'on' : 'off'),
                render: (props: Record<string, unknown>, state: { disabled: boolean }) =>
                  h('tr', { ...props, 'data-state': String(state.disabled) }),
                'data-testid': 'row',
              } as never,
              () =>
                h(
                  DataTable.Cell,
                  { render: h('td', { 'data-testid': 'cell', class: 'custom' }) },
                  () => 'x',
                ),
            ),
          ]),
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.className).toBe('full')
    expect(root.style.color).toBe('blue')
    expect(byId(container, 'row').className).toBe('off')
    expect(byId(container, 'row').getAttribute('data-state')).toBe('false')
    expect(byId(container, 'row').getAttribute('role')).toBe('row')
    expect(byId(container, 'cell').getAttribute('role')).toBe('cell')
    expect(byId(container, 'cell').className).toContain('custom')
  })

  it('keeps the order of rows the parent re-sorts', async () => {
    const people = ref<Person[]>(PEOPLE)
    const container = mount(() => table({ grid: true }, { people: people.value }))
    await settle()
    people.value = PEOPLE.toReversed()
    await settle()
    expect(
      [...container.querySelectorAll('tbody > tr')].map((row) => row.getAttribute('data-testid')),
    ).toEqual(['row-c', 'row-b', 'row-a'])
    const cell = byId(container, 'age-c')
    cell.focus()
    await key(cell, 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'age-b'))
  })

  it('throws for a part outside a Root, a section or a Row, and a trigger outside a ColumnHeader', async () => {
    expect(() => mount(() => h(DataTable.Body))).toThrow(/DataTableRootContext is missing/)
    expect(() => mount(() => h(DataTable.Cell))).toThrow(/DataTableRootContext is missing/)
    expect(() =>
      mount(() => h(DataTable.Root, { 'aria-label': 'x' }, () => h(DataTable.Row))),
    ).toThrow(/DataTableSectionContext is missing/)
    expect(() =>
      mount(() =>
        h(DataTable.Root, { 'aria-label': 'x' }, () =>
          h(DataTable.Body, null, () => h(DataTable.Cell)),
        ),
      ),
    ).toThrow(/DataTableRowContext is missing/)
    expect(() =>
      mount(() =>
        h(DataTable.Root, { 'aria-label': 'x' }, () =>
          h(DataTable.Header, null, () => h(DataTable.Row, null, () => h(DataTable.SortTrigger))),
        ),
      ),
    ).toThrow(/DataTableColumnHeaderContext is missing/)
    clearLogs()
  })

  it('warns for a table with no name, a selectable row with no header and a trigger with no column', async () => {
    mount(() =>
      h(DataTable.Root, { selectable: true, grid: true }, () => [
        h(DataTable.Header, null, () =>
          h(DataTable.Row, null, () =>
            h(DataTable.ColumnHeader, null, () => h(DataTable.SortTrigger)),
          ),
        ),
        h(DataTable.Body, null, () => h(DataTable.Row, { value: 'a' }, () => h(DataTable.Cell))),
      ]),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 10))
    const text = logged()
    expect(text).toContain('A Data Table has no accessible name')
    expect(text).toContain('has no <DataTable.RowHeader>')
    expect(text).toContain('has no `column`')
    clearLogs()
  })

  it('warns for a SelectAllCheckbox without multiple and a virtualized table without rows', async () => {
    mount(() =>
      h(DataTable.Root, { 'aria-label': 'x', virtualized: true }, () => [
        h(DataTable.Header, null, () =>
          h(DataTable.Row, null, () =>
            h(DataTable.ColumnHeader, null, () => h(DataTable.SelectAllCheckbox)),
          ),
        ),
      ]),
    )
    await settle()
    const text = logged()
    expect(text).toContain('needs <DataTable.Root multiple>')
    expect(text).toContain('needs `rows`')
    clearLogs()
  })

  it('renders on the server and hydrates without logging', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="grid"')
    expect(html).toContain('aria-sort="ascending"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(container.querySelectorAll('tbody > tr').length).toBe(3)
    expect(byId(container, 'row-b').getAttribute('aria-selected')).toBe('true')
    expect(logged()).toBe('')
    await press(byId(container, 'check-a'))
    expect(byId(container, 'row-a').getAttribute('aria-selected')).toBe('true')
  })
})
