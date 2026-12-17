import { createMemo, createSignal, For, Show } from 'solid-js'
import type { DataTableSort } from '@hamur/ui-solid/data-table'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DataTable,
  DataTableBody,
  DataTableCaption,
  DataTableCell,
  DataTableColumnHeader,
  DataTableEmpty,
  DataTableFooter,
  DataTableHeader,
  DataTablePagination,
  DataTableRow,
  DataTableRowCheckbox,
  DataTableRowHeader,
  DataTableSelectAllCheckbox,
  DataTableSortTrigger,
  DataTableViewOptions,
} from '../../solid/data-table.tsx'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { checkboxClassName } from '../../styles/checkbox.ts'
import * as styles from '../../styles/data-table.ts'
import {
  tableBodyClassName,
  tableCellClassName,
  tableClassName,
  tableFooterClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { columns, payments, view } from '../data-table-fixture.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Payments(props: { pageSize?: number }) {
  const [query, setQuery] = createSignal('')
  const [sort, setSort] = createSignal<DataTableSort>(null)
  const [visible, setVisible] = createSignal(columns.map((column) => column.value))
  const [selected, setSelected] = createSignal<string[]>([])
  const [page, setPage] = createSignal(1)
  const [pageSize, setPageSize] = createSignal(props.pageSize ?? 10)
  const current = createMemo(() => view(query(), sort(), page(), pageSize()))
  return (
    <div>
      <input
        data-slot="filter"
        value={query()}
        onInput={(event) => {
          setQuery(event.currentTarget.value)
          setPage(1)
        }}
      />
      <DataTableViewOptions columns={columns} visible={visible()} onVisibleChange={setVisible} />
      <DataTable
        aria-label="Payments"
        selectable
        multiple
        value={selected()}
        onValueChange={(next) => setSelected(next as string[])}
        sort={sort()}
        onSortChange={setSort}
      >
        <DataTableCaption>Payments</DataTableCaption>
        <DataTableHeader>
          <DataTableRow>
            <DataTableColumnHeader>
              <DataTableSelectAllCheckbox />
            </DataTableColumnHeader>
            <Show when={visible().includes('status')}>
              <DataTableColumnHeader>Status</DataTableColumnHeader>
            </Show>
            <Show when={visible().includes('email')}>
              <DataTableColumnHeader column="email">
                <DataTableSortTrigger>Email</DataTableSortTrigger>
              </DataTableColumnHeader>
            </Show>
            <Show when={visible().includes('amount')}>
              <DataTableColumnHeader column="amount">
                <DataTableSortTrigger>Amount</DataTableSortTrigger>
              </DataTableColumnHeader>
            </Show>
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          <For each={current().rows}>
            {(payment) => (
              <DataTableRow value={payment.id}>
                <DataTableCell>
                  <DataTableRowCheckbox />
                </DataTableCell>
                <Show when={visible().includes('status')}>
                  <DataTableCell>{payment.status}</DataTableCell>
                </Show>
                <Show when={visible().includes('email')}>
                  <DataTableRowHeader>{payment.email}</DataTableRowHeader>
                </Show>
                <Show when={visible().includes('amount')}>
                  <DataTableCell>{payment.amount}</DataTableCell>
                </Show>
              </DataTableRow>
            )}
          </For>
          <DataTableEmpty colspan={visible().length + 1}>No results.</DataTableEmpty>
        </DataTableBody>
        <DataTableFooter>
          <DataTableRow>
            <DataTableCell colspan={visible().length + 1}>Total {payments.length}</DataTableCell>
          </DataTableRow>
        </DataTableFooter>
      </DataTable>
      <DataTablePagination
        itemCount={current().filtered.length}
        pageSize={pageSize()}
        onPageSizeChange={(size) => {
          setPageSize(size)
          setPage(1)
        }}
        pageSizeOptions={[2, 10]}
        value={page()}
        onValueChange={setPage}
        selection={`${selected().length} of ${current().filtered.length} row(s) selected.`}
      />
    </div>
  )
}

const rows = () => [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')]

/** The text of one column (1-based, the select column is 1) in each body row. */
const cellTexts = (index: number) => rows().map((row) => row.cells[index - 1]?.textContent)

const headerCells = () => [...document.querySelectorAll<HTMLTableCellElement>('thead th')]

function byText(selector: string, text: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (element) => element.textContent?.trim() === text,
  )!
}

const button = (label: string) => byText('button', label)
const trigger = (title: string) => byText('[data-slot="data-table-sort-trigger"]', title)
const selectAll = () => document.querySelector<HTMLElement>('[aria-label="Select all"]')!
const pagination = () => slot('data-table-pagination')!
const pageText = () =>
  pagination().querySelector('[data-slot="data-table-pagination"] > div > span')

async function change(element: HTMLInputElement | HTMLSelectElement, value: string) {
  await interact(() => {
    const prototype = element instanceof HTMLInputElement ? HTMLInputElement : HTMLSelectElement
    Object.getOwnPropertyDescriptor(prototype.prototype, 'value')!.set!.call(element, value)
    element.dispatchEvent(
      new Event(element instanceof HTMLInputElement ? 'input' : 'change', { bubbles: true }),
    )
  })
}

const page = () =>
  [...pagination().querySelectorAll('*')].find(
    (element) =>
      /^Page \d+ of \d+$/.test(element.textContent ?? '') && element.children.length === 0,
  )!.textContent

describe('DataTable', () => {
  it('renders the table in its bordered scrolling container, with every part styled', async () => {
    await render(() => <Payments />)
    const container = slot('data-table-container')!
    expect(container.className).toBe(styles.dataTableClassName)
    const table = slot('data-table')!
    expect(table.tagName).toBe('TABLE')
    expect(table.parentElement).toBe(container)
    expect(table.className).toBe(tableClassName)
    expect(table.getAttribute('aria-label')).toBe('Payments')
    expect(slot('data-table-caption')!.className).toBe(styles.dataTableCaptionClassName)
    expect(slot('data-table-header')!.className).toBe(tableHeaderClassName)
    expect(slot('data-table-body')!.className).toBe(tableBodyClassName)
    expect(slot('data-table-footer')!.className).toBe(tableFooterClassName)
    expect(rows()[0].className).toBe(cn(tableRowClassName, styles.dataTableRowClassName))
    expect(headerCells()[1].className).toBe(tableHeadClassName)
    expect(rows()[0].cells[1].className).toBe(tableCellClassName)
    expect(rows()[0].cells[2].className).toBe(
      cn(tableCellClassName, styles.dataTableRowHeaderClassName),
    )
    expect(cellTexts(3)).toEqual(payments.map((payment) => payment.email))
  })

  it('merges class after the classes of the table and its parts', async () => {
    await render(() => (
      <DataTable aria-label="Merged" class="mt-7">
        <DataTableBody class="mt-8">
          <DataTableRow class="mt-9">
            <DataTableCell class="mt-10">x</DataTableCell>
          </DataTableRow>
        </DataTableBody>
      </DataTable>
    ))
    expect(slot('data-table')!.className).toBe(cn(tableClassName, 'mt-7'))
    expect(slot('data-table-body')!.className).toBe(cn(tableBodyClassName, 'mt-8'))
    expect(slot('data-table-cell')!.className).toBe(cn(tableCellClassName, 'mt-10'))
  })

  it('sorts a column from its trigger: ascending, descending, then unsorted', async () => {
    await render(() => <Payments />)
    expect(trigger('Amount').className).toContain('-ms-3')
    expect(headerCells().some((th) => th.hasAttribute('aria-sort'))).toBe(false)
    await interact(() => trigger('Amount').click())
    expect(cellTexts(4)).toEqual(['242', '316', '721', '837', '874'])
    expect(headerCells()[3].getAttribute('aria-sort')).toBe('ascending')
    expect(trigger('Amount').getAttribute('data-sort-direction')).toBe('ascending')
    await interact(() => trigger('Amount').click())
    expect(cellTexts(4)).toEqual(['874', '837', '721', '316', '242'])
    expect(headerCells()[3].getAttribute('aria-sort')).toBe('descending')
    await interact(() => trigger('Amount').click())
    expect(cellTexts(4)).toEqual(['316', '242', '837', '874', '721'])
    expect(headerCells().some((th) => th.hasAttribute('aria-sort'))).toBe(false)
  })

  it('shows one arrow in the indicator: the sorted direction, or the double chevron', async () => {
    await render(() => <Payments />)
    const icons = () =>
      [...trigger('Email').querySelectorAll('svg')].map((svg) => svg.getAttribute('class'))
    expect(icons()).toEqual([
      styles.dataTableSortUnsortedClassName,
      styles.dataTableSortAscendingClassName,
      styles.dataTableSortDescendingClassName,
    ])
    const indicator = trigger('Email').querySelector('[data-slot="data-table-sort-indicator"]')!
    expect(indicator.className).toBe(styles.dataTableSortIndicatorClassName)
    expect(indicator.hasAttribute('data-sort-direction')).toBe(false)
    await interact(() => trigger('Email').click())
    expect(indicator.getAttribute('data-sort-direction')).toBe('ascending')
    expect(
      trigger('Amount')
        .querySelector('[data-slot="data-table-sort-indicator"]')!
        .hasAttribute('data-sort-direction'),
    ).toBe(false)
  })

  it('filters the rows by email and shows "No results." when none match', async () => {
    await render(() => <Payments />)
    const input = slot('filter') as HTMLInputElement
    await change(input, 'abe')
    expect(cellTexts(3)).toEqual(['Abe45@example.com'])
    await change(input, 'nobody')
    expect(rows()).toHaveLength(1)
    const empty = rows()[0].cells[0]
    expect(empty.textContent).toBe('No results.')
    expect(empty.colSpan).toBe(4)
    expect(empty.className).toBe(cn(tableCellClassName, styles.dataTableEmptyClassName))
    expect(slot('data-table')!.hasAttribute('data-empty')).toBe(true)
  })

  it("pages the app's rows with the first, previous, next and last buttons", async () => {
    await render(() => <Payments pageSize={2} />)
    expect(pagination().className).toBe(styles.dataTablePaginationClassName)
    expect(page()).toBe('Page 1 of 3')
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Abe45@example.com'])
    expect(button('Go to previous page').getAttribute('aria-disabled')).toBe('true')
    await interact(() => button('Go to next page').click())
    expect(cellTexts(3)).toEqual(['Monserrat44@example.com', 'Silas22@example.com'])
    expect(page()).toBe('Page 2 of 3')
    await interact(() => button('Go to last page').click())
    expect(cellTexts(3)).toEqual(['carmella@example.com'])
    expect(button('Go to next page').getAttribute('aria-disabled')).toBe('true')
    await interact(() => button('Go to first page').click())
    expect(page()).toBe('Page 1 of 3')
  })

  it('keeps focus on Next after pressing it until the last page', async () => {
    await render(() => <Payments pageSize={2} />)
    const next = button('Go to next page')
    await interact(() => next.focus())
    await interact(() => next.click())
    await interact(() => next.click())
    expect(page()).toBe('Page 3 of 3')
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(next)
  })

  it('changes the page size from the native "Rows per page" select', async () => {
    await render(() => <Payments pageSize={2} />)
    const select = pagination().querySelector('select')!
    expect(select.className).toBe(styles.dataTablePaginationPageSizeSelectClassName)
    expect([...select.options].map((option) => option.value)).toEqual(['2', '10'])
    expect(rows()).toHaveLength(2)
    await change(select, '10')
    expect(rows()).toHaveLength(5)
    expect(page()).toBe('Page 1 of 1')
  })

  it('selects rows from their checkboxes and shows the count in the selection slot', async () => {
    await render(() => <Payments />)
    expect(pagination().textContent).toContain('0 of 5 row(s) selected.')
    const checkbox = rows()[1].querySelector<HTMLElement>('[role="checkbox"]')!
    expect(checkbox.className).toBe(cn(checkboxClassName, styles.dataTableCheckboxClassName))
    expect(rows()[1].hasAttribute('data-selected')).toBe(false)
    await interact(() => checkbox.click())
    expect(rows()[1].hasAttribute('data-selected')).toBe(true)
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(pagination().textContent).toContain('1 of 5 row(s) selected.')
    expect(selectAll().getAttribute('aria-checked')).toBe('mixed')
  })

  it('selects every row of the page from the header checkbox', async () => {
    await render(() => <Payments />)
    expect(selectAll().getAttribute('aria-checked')).toBe('false')
    await interact(() => selectAll().click())
    expect(rows().every((row) => row.hasAttribute('data-selected'))).toBe(true)
    expect(selectAll().getAttribute('aria-checked')).toBe('true')
    expect(pagination().textContent).toContain('5 of 5 row(s) selected.')
  })

  it('names each row checkbox "Select" and its row header', async () => {
    await render(() => <Payments />)
    const checkbox = rows()[0].querySelector<HTMLElement>('[role="checkbox"]')!
    const names = checkbox
      .getAttribute('aria-labelledby')!
      .split(' ')
      .map((id) => {
        const element = document.getElementById(id)!
        return element === checkbox ? checkbox.getAttribute('aria-label') : element.textContent
      })
    expect(names).toEqual(['Select', 'ken99@example.com'])
  })

  it('hides and shows a column from the view options', async () => {
    await render(() => <Payments />)
    const open = button('View')
    expect(open.className).toContain('ms-auto')
    await interact(() => open.click())
    const items = () => [...document.querySelectorAll('[data-slot="dropdown-menu-checkbox-item"]')]
    expect(items().map((item) => item.textContent)).toEqual(['Status', 'Email', 'Amount'])
    expect(items().map((item) => item.getAttribute('aria-checked'))).toEqual([
      'true',
      'true',
      'true',
    ])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'Status').click())
    expect(headerCells().map((th) => th.textContent)).toEqual(['', 'Email', 'Amount'])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'Status').click())
    expect(headerCells()).toHaveLength(4)
  })
})

describe('the emitted data-table item', () => {
  const item = buildRegistry({ entries: registry }).items.solid!['data-table']

  it('pins no package but the headless one and depends on the Table, Dropdown Menu, Checkbox and Button items', () => {
    expect(item.dependencies).toEqual(['@hamur/ui-solid'])
    expect(item.registryDependencies?.map((url) => url.split('/').pop())).toEqual([
      'utils.json',
      'button.json',
      'checkbox.json',
      'dropdown-menu.json',
      'table.json',
    ])
  })

  it('imports the sibling items and writes the class strings into the file', () => {
    const content = item.files![0].content
    expect(content).toContain("import { Button } from '@/components/ui/button'")
    expect(content).toContain(`const dataTableClassName = '${styles.dataTableClassName}'`)
    expect(content).not.toContain('../styles/')
  })
})
