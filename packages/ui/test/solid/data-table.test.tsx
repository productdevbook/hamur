import { createSignal } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTableViewOptions,
  createDataTableColumnHelper,
  useDataTable,
} from '../../solid/data-table.tsx'
import { Input } from '../../solid/input.tsx'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { checkboxClassName } from '../../styles/checkbox.ts'
import * as styles from '../../styles/data-table.ts'
import { tableCellClassName, tableRowClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

// shadcn's data-table example ("payments"), over the item's parts.
interface Payment {
  id: string
  amount: number
  status: 'pending' | 'processing' | 'success' | 'failed'
  email: string
}

const data: Payment[] = [
  { id: 'm5gr84i9', amount: 316, status: 'success', email: 'ken99@example.com' },
  { id: '3u1reuv4', amount: 242, status: 'success', email: 'Abe45@example.com' },
  { id: 'derv1ws0', amount: 837, status: 'processing', email: 'Monserrat44@example.com' },
  { id: '5kma53ae', amount: 874, status: 'success', email: 'Silas22@example.com' },
  { id: 'bhqecj4p', amount: 721, status: 'failed', email: 'carmella@example.com' },
]

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.display({
    id: 'select',
    header: () => <DataTableSelectAllCheckbox />,
    cell: () => <DataTableRowCheckbox />,
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('email', {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
  }),
  helper.accessor('amount', {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Amount" />,
  }),
])

function Payments(props: { pageSize?: number }) {
  const table = useDataTable({
    columns,
    data,
    getRowId: (row) => row.id,
    initialState: { pagination: { pageIndex: 0, pageSize: props.pageSize ?? 10 } },
  })
  return (
    <div>
      <Input
        placeholder="Filter emails..."
        value={(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''}
        onInput={(event) => table.getColumn('email')?.setFilterValue(event.currentTarget.value)}
      />
      <DataTableViewOptions table={table} />
      <DataTable table={table} rowHeader="email" aria-label="Payments" />
      <DataTablePagination table={table} />
    </div>
  )
}

function rows() {
  return [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')]
}

/** The text of one column (1-based, the select column is 1) in each body row. */
function cellTexts(index: number) {
  return rows().map((row) => row.cells[index - 1]?.textContent)
}

function byText(selector: string, text: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (element) => element.textContent?.trim() === text,
  )!
}

function button(label: string) {
  return byText('button', label)
}

async function type(input: HTMLInputElement, value: string) {
  await interact(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function emailTrigger() {
  return byText('[data-slot="data-table-column-header"]', 'Email').querySelector('button')!
}

/** "Page n of m". */
function page() {
  return [...document.querySelectorAll('div')].find((div) =>
    /^Page \d+ of \d+$/.test(div.textContent ?? ''),
  )!
}

async function sortBy(title: string, direction: 'Asc' | 'Desc') {
  const header = byText('[data-slot="data-table-column-header"]', title)
  await interact(() => header.querySelector('button')!.click())
  await interact(() => byText('[data-slot="dropdown-menu-item"]', direction).click())
}

const headerCells = () => [...document.querySelectorAll('thead th')]
const selectAllBox = () => document.querySelector<HTMLElement>('[aria-label="Select all"]')!

describe('DataTable', () => {
  it('renders the bordered table, a header per column and a row per payment', async () => {
    await render(() => <Payments />)
    const table = slot('data-table')!
    expect(table.getAttribute('class')).toBe(cn(styles.dataTableClassName))
    expect(table.querySelector('[data-slot="table"]')).not.toBe(null)
    expect([...document.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
      '',
      'Status',
      'Email',
      'Amount',
    ])
    expect(cellTexts(3)).toEqual(data.map((payment) => payment.email))
    expect(rows()[0].getAttribute('class')).toBe(cn(tableRowClassName))
  })

  it('follows data passed as a getter', async () => {
    const [rowsOf, setRows] = createSignal(data.slice(0, 2))
    function Live() {
      const table = useDataTable({
        columns,
        get data() {
          return rowsOf()
        },
        getRowId: (row) => row.id,
      })
      return <DataTable table={table} rowHeader="email" aria-label="Payments" />
    }
    await render(() => <Live />)
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Abe45@example.com'])
    await interact(() => setRows(data.slice(3)))
    expect(cellTexts(3)).toEqual(['Silas22@example.com', 'carmella@example.com'])
  })

  it('sorts a column from its header menu, descending and then ascending', async () => {
    await render(() => <Payments />)
    expect(cellTexts(4)).toEqual(['316', '242', '837', '874', '721'])
    await sortBy('Amount', 'Desc')
    expect(cellTexts(4)).toEqual(['874', '837', '721', '316', '242'])
    await sortBy('Amount', 'Asc')
    expect(cellTexts(4)).toEqual(['242', '316', '721', '837', '874'])
  })

  it('shows the sort direction on the header trigger', async () => {
    await render(() => <Payments />)
    expect(emailTrigger().getAttribute('class')).toContain('-ml-3')
    const before = emailTrigger().innerHTML
    await sortBy('Email', 'Desc')
    expect(emailTrigger().innerHTML).not.toBe(before)
    expect(cellTexts(3)[0]).toBe('Silas22@example.com')
  })

  it('hides a column from its header menu', async () => {
    await render(() => <Payments />)
    await sortBy('Email', 'Desc')
    const header = byText('[data-slot="data-table-column-header"]', 'Email')
    await interact(() => header.querySelector('button')!.click())
    await interact(() => byText('[data-slot="dropdown-menu-item"]', 'Hide').click())
    expect([...document.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
      '',
      'Status',
      'Amount',
    ])
  })

  it('renders the title alone for a column that cannot sort', async () => {
    const helper2 = createDataTableColumnHelper<Payment>()
    const fixed = helper2.columns([
      helper2.accessor('email', {
        enableSorting: false,
        header: ({ column: email }) => <DataTableColumnHeader column={email} title="Email" />,
      }),
    ])
    function Fixed() {
      const table = useDataTable({ columns: fixed, data, enableRowSelection: false })
      return <DataTable table={table} aria-label="Payments" />
    }
    await render(() => <Fixed />)
    const header = slot('data-table-column-header')!
    expect(header.textContent).toBe('Email')
    expect(header.querySelector('button')).toBe(null)
  })

  it('filters the rows by the email column and shows "No results." when none match', async () => {
    await render(() => <Payments />)
    const input = document.querySelector<HTMLInputElement>('[data-slot="input"]')!
    await type(input, 'example.com')
    expect(rows()).toHaveLength(5)
    await type(input, 'abe')
    expect(cellTexts(3)).toEqual(['Abe45@example.com'])
    await type(input, 'nobody')
    expect(rows()).toHaveLength(1)
    const empty = rows()[0].cells[0]
    expect(empty.textContent).toBe('No results.')
    expect(empty.colSpan).toBe(4)
    expect(empty.getAttribute('class')).toContain('h-24 text-center')
  })

  // table-core resets the page from inside its filtered row model; Solid 2 refuses a write there,
  // so the adapter moves it to a microtask.
  it('goes back to the first page when a filter changes the rows on a later page', async () => {
    await render(() => <Payments pageSize={2} />)
    await interact(() => button('Go to next page').click())
    expect(page().textContent).toBe('Page 2 of 3')
    await type(document.querySelector<HTMLInputElement>('[data-slot="input"]')!, 'n')
    expect(page().textContent).toBe('Page 1 of 1')
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Monserrat44@example.com'])
  })

  it('paginates with the next, previous, last and first page buttons', async () => {
    await render(() => <Payments pageSize={2} />)
    expect(page().textContent).toBe('Page 1 of 3')
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Abe45@example.com'])
    expect(button('Go to previous page').getAttribute('aria-disabled')).toBe('true')
    await interact(() => button('Go to next page').click())
    expect(cellTexts(3)).toEqual(['Monserrat44@example.com', 'Silas22@example.com'])
    expect(page().textContent).toBe('Page 2 of 3')
    await interact(() => button('Go to previous page').click())
    expect(page().textContent).toBe('Page 1 of 3')
    // From the first page, "last" skips a page that "next" would not.
    await interact(() => button('Go to last page').click())
    expect(cellTexts(3)).toEqual(['carmella@example.com'])
    expect(button('Go to next page').getAttribute('aria-disabled')).toBe('true')
    await interact(() => button('Go to previous page').click())
    expect(page().textContent).toBe('Page 2 of 3')
    await interact(() => button('Go to last page').click())
    // From the last page, "first" skips a page that "previous" would not.
    await interact(() => button('Go to first page').click())
    expect(page().textContent).toBe('Page 1 of 3')
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Abe45@example.com'])
  })

  it('keeps focus on Next after pressing it until the last page', async () => {
    await render(() => <Payments pageSize={2} />)
    const input = document.querySelector<HTMLInputElement>('[data-slot="input"]')!
    const next = button('Go to next page')
    await interact(() => input.focus())
    expect(document.activeElement).toBe(input)
    await interact(() => next.focus())
    await interact(() => next.click())
    await interact(() => next.click())
    expect(page().textContent).toBe('Page 3 of 3')
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(next.hasAttribute('disabled')).toBe(false)
    expect(document.activeElement).toBe(next)
  })

  it('changes the page size from "Rows per page"', async () => {
    await render(() => <Payments pageSize={2} />)
    expect(rows()).toHaveLength(2)
    const trigger = document.querySelector<HTMLElement>('[aria-label="Rows per page"]')!
    expect(trigger.getAttribute('class')).toContain('w-[70px]')
    await interact(() => trigger.click())
    await interact(() => byText('[data-slot="select-item"]', '10').click())
    expect(rows()).toHaveLength(5)
    expect(document.body.textContent).toContain('Page 1 of 1')
  })

  it('selects a row from its checkbox and counts it', async () => {
    await render(() => <Payments />)
    const pagination = slot('data-table-pagination')!
    expect(pagination.textContent).toContain('0 of 5 row(s) selected.')
    const checkbox = rows()[1].querySelector<HTMLElement>('[role="checkbox"]')!
    expect(rows()[1].hasAttribute('data-state')).toBe(false)
    await interact(() => checkbox.click())
    expect(rows()[1].getAttribute('data-state')).toBe('selected')
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(pagination.textContent).toContain('1 of 5 row(s) selected.')
    const all = document.querySelector<HTMLElement>('[aria-label="Select all"]')!
    expect(all.getAttribute('aria-checked')).toBe('mixed')
  })

  it('selects every row of the page from the header checkbox', async () => {
    await render(() => <Payments />)
    const all = document.querySelector<HTMLElement>('[aria-label="Select all"]')!
    expect(all.getAttribute('aria-checked')).toBe('false')
    await interact(() => all.click())
    expect(rows().every((row) => row.getAttribute('data-state') === 'selected')).toBe(true)
    expect(all.getAttribute('aria-checked')).toBe('true')
    expect(slot('data-table-pagination')!.textContent).toContain('5 of 5 row(s) selected.')
  })

  it('hides and shows a column from the view options', async () => {
    await render(() => <Payments />)
    const trigger = button('View')
    expect(trigger.getAttribute('class')).toContain('ml-auto')
    await interact(() => trigger.click())
    const items = [...document.querySelectorAll('[data-slot="dropdown-menu-checkbox-item"]')]
    // The select column cannot hide, so only the data columns are listed.
    expect(items.map((item) => item.textContent)).toEqual(['status', 'email', 'amount'])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'status').click())
    expect([...document.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
      '',
      'Email',
      'Amount',
    ])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'status').click())
    expect(document.querySelectorAll('thead th')).toHaveLength(4)
  })

  it('renders the Data Table parts in table mode, the row header a th of the rowHeader column', async () => {
    await render(() => <Payments />)
    const table = slot('table')!
    expect(table.tagName).toBe('TABLE')
    expect(table.getAttribute('role')).toBe('table')
    expect(table.getAttribute('aria-label')).toBe('Payments')
    expect(table.parentElement!.getAttribute('data-slot')).toBe('table-container')
    expect(table.nextElementSibling!.getAttribute('role')).toBe('status')
    const cells = rows()[0].cells
    expect([...cells].map((cell) => cell.getAttribute('role'))).toEqual([
      'cell',
      'cell',
      'rowheader',
      'cell',
    ])
    expect(cells[2].tagName).toBe('TH')
    expect(cells[2].className).toBe(cn(tableCellClassName, styles.dataTableRowHeaderClassName))
    expect(table.querySelector('td[tabindex], th[tabindex]')).toBe(null)
  })

  it('names each row checkbox "Select" and its row header', async () => {
    await render(() => <Payments />)
    const checkbox = rows()[0].querySelector<HTMLElement>('[role="checkbox"]')!
    expect(checkbox.getAttribute('data-slot')).toBe('data-table-row-checkbox')
    expect(checkbox.className).toBe(cn(checkboxClassName, styles.dataTableCheckboxClassName))
    const names = checkbox
      .getAttribute('aria-labelledby')!
      .split(' ')
      .map((id) => {
        const element = document.getElementById(id)!
        return element === checkbox ? checkbox.getAttribute('aria-label') : element.textContent
      })
    expect(names).toEqual(['Select', 'ken99@example.com'])
  })

  it('sets aria-sort on the header TanStack sorts by, from its menu', async () => {
    await render(() => <Payments />)
    expect(headerCells().some((th) => th.hasAttribute('aria-sort'))).toBe(false)
    await sortBy('Amount', 'Desc')
    expect(headerCells()[3].getAttribute('aria-sort')).toBe('descending')
    await sortBy('Email', 'Asc')
    expect(headerCells()[3].hasAttribute('aria-sort')).toBe(false)
    expect(headerCells()[2].getAttribute('aria-sort')).toBe('ascending')
    expect(slot('table')!.hasAttribute('data-sorted')).toBe(true)
  })

  it('selects a range of rows with Shift on a row checkbox', async () => {
    await render(() => <Payments />)
    const box = (index: number) => rows()[index].querySelector<HTMLElement>('[role="checkbox"]')!
    await interact(() => box(0).click())
    await interact(() =>
      box(3).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })),
    )
    expect(rows().map((row) => row.getAttribute('data-state'))).toEqual([
      'selected',
      'selected',
      'selected',
      'selected',
      null,
    ])
    expect(slot('data-table-pagination')!.textContent).toContain('4 of 5 row(s) selected.')
  })

  it('selects the page from the select-all checkbox and keeps the rows of other pages', async () => {
    await render(() => <Payments pageSize={2} />)
    await interact(() => selectAllBox().click())
    expect(selectAllBox().getAttribute('aria-checked')).toBe('true')
    await interact(() => button('Go to next page').click())
    expect(selectAllBox().getAttribute('aria-checked')).toBe('false')
    await interact(() => rows()[0].querySelector<HTMLElement>('[role="checkbox"]')!.click())
    expect(selectAllBox().getAttribute('aria-checked')).toBe('mixed')
    expect(selectAllBox().querySelector('[data-slot="data-table-checkbox-indicator"]')).not.toBe(
      null,
    )
    expect(slot('data-table-pagination')!.textContent).toContain('3 of 5 row(s) selected.')
    await interact(() => selectAllBox().click())
    expect(slot('data-table-pagination')!.textContent).toContain('4 of 5 row(s) selected.')
  })

  it('renders "No results." in the Empty row, which takes no row checkbox', async () => {
    await render(() => <Payments />)
    const input = document.querySelector<HTMLInputElement>('[data-slot="input"]')!
    await type(input, 'nobody')
    expect(slot('table')!.hasAttribute('data-empty')).toBe(true)
    expect(rows()[0].querySelector('[role="checkbox"]')).toBe(null)
    expect(
      document
        .querySelector<HTMLElement>('[aria-label="Select all"]')!
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
})

describe('the emitted data-table item', () => {
  const item = buildRegistry({ entries: registry }).items.solid!['data-table']

  it('pins table-core and depends on the Table, Dropdown Menu, Select and Button items', () => {
    expect(item.dependencies).toEqual(['@hamur/ui-solid', '@tanstack/table-core@9.3.1'])
    expect(item.registryDependencies?.map((url) => url.split('/').pop())).toEqual([
      'utils.json',
      'button.json',
      'checkbox.json',
      'dropdown-menu.json',
      'input.json',
      'select.json',
      'table.json',
    ])
  })

  it('imports the sibling items and writes the class strings into the file', () => {
    const content = item.files![0].content
    expect(content).toContain("import { Button } from '@/components/ui/button'")
    expect(content).toContain("from '@hamur/ui-solid/unstable-tanstack-table'")
    expect(content).toContain("const dataTableClassName = 'overflow-hidden rounded-md border'")
    expect(content).not.toContain('../styles/')
  })
})
