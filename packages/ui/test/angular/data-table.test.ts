import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { flexRenderComponent } from '@tanstack/angular-table'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTableViewOptions,
  createDataTableColumnHelper,
  useDataTable,
} from '../../angular/data-table/data-table.ts'
import { Input } from '../../angular/input/input.ts'
import { checkboxClassName } from '../../styles/checkbox.ts'
import * as styles from '../../styles/data-table.ts'
import { tableCellClassName, tableRowClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

// shadcn's data-table example ("payments"), over the item's parts, as test/react/data-table.test.tsx.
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
    header: () => flexRenderComponent(DataTableSelectAllCheckbox),
    cell: () => flexRenderComponent(DataTableRowCheckbox),
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('email', {
    header: ({ column }) =>
      flexRenderComponent(DataTableColumnHeader, { inputs: { column, title: 'Email' } }),
  }),
  helper.accessor('amount', {
    header: ({ column }) =>
      flexRenderComponent(DataTableColumnHeader, { inputs: { column, title: 'Amount' } }),
  }),
])

const template = `
  <div>
    <input
      uiInput
      placeholder="Filter emails..."
      [value]="$any(table.getColumn('email')?.getFilterValue()) ?? ''"
      (input)="table.getColumn('email')?.setFilterValue($any($event.target).value)"
    />
    <div uiDataTableViewOptions [table]="table"></div>
    <div uiDataTable [table]="table" rowHeader="email" aria-label="Payments"></div>
    <div uiDataTablePagination [table]="table"></div>
  </div>
`

const imports = [Input, DataTable, DataTablePagination, DataTableViewOptions]

let hosts = 0

/** The payments page with `pageSize` rows per page, as React's `<Payments pageSize={…} />`. */
function payments(pageSize = 10): Type<object> {
  hosts += 1
  return Component({ selector: `ui-payments-${hosts}`, imports, template })(
    class {
      readonly table = useDataTable(() => ({
        columns,
        data,
        getRowId: (row: Payment) => row.id,
        initialState: { pagination: { pageIndex: 0, pageSize } },
      }))
    },
  ) as Type<object>
}

function rows() {
  return [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')]
}

/** The text of one column (1-based, the select column is 1) in each body row. */
function cellTexts(index: number) {
  return rows().map((row) => row.cells[index - 1]?.textContent?.trim())
}

function headers() {
  return [...document.querySelectorAll('thead th')].map((th) => th.textContent?.trim())
}

function byText(selector: string, text: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (element) => element.textContent?.trim() === text,
  )!
}

function button(label: string) {
  return byText('button', label)
}

/** Runs `action`, then lets Angular, TanStack's microtasks and the popups settle. */
async function interact(action: () => void) {
  action()
  for (let i = 0; i < 3; i += 1) {
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function type(input: HTMLInputElement, value: string) {
  await interact(() => {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** The element `selector` names with `text`, once a portal has rendered it. */
async function waitForText(selector: string, text: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = byText(selector, text)
    expect(element).toBeDefined()
    return element
  })
}

function emailTrigger() {
  return byText('[data-slot="data-table-column-header"]', 'Email').querySelector('button')!
}

/** "Page n of m". */
function page() {
  return [...document.querySelectorAll('div')].find((div) =>
    /^Page \d+ of \d+$/.test(div.textContent?.trim() ?? ''),
  )!
}

async function openHeaderMenu(title: string) {
  const header = byText('[data-slot="data-table-column-header"]', title)
  await interact(() => header.querySelector('button')!.click())
}

async function sortBy(title: string, direction: 'Asc' | 'Desc') {
  await openHeaderMenu(title)
  const item = await waitForText('[data-slot="dropdown-menu-item"]', direction)
  await interact(() => item.click())
}

const headerCells = () => [...document.querySelectorAll('thead th')]
const selectAllBox = () => document.querySelector<HTMLElement>('[aria-label="Select all"]')!

describe('DataTable', () => {
  it('renders the bordered table, a header per column and a row per payment', async () => {
    await render(payments())
    const table = slot('data-table')!
    expect(classes(table)).toEqual(classesOf(cn(styles.dataTableClassName)))
    expect(table.querySelector('[data-slot="table"]')).not.toBe(null)
    expect(headers()).toEqual(['', 'Status', 'Email', 'Amount'])
    expect(cellTexts(3)).toEqual(data.map((payment) => payment.email))
    expect(classes(rows()[0])).toEqual(classesOf(cn(tableRowClassName)))
  })

  it('sorts a column from its header menu, descending and then ascending', async () => {
    await render(payments())
    expect(cellTexts(4)).toEqual(['316', '242', '837', '874', '721'])
    await sortBy('Amount', 'Desc')
    expect(cellTexts(4)).toEqual(['874', '837', '721', '316', '242'])
    await sortBy('Amount', 'Asc')
    expect(cellTexts(4)).toEqual(['242', '316', '721', '837', '874'])
  })

  it('shows the sort direction on the header trigger', async () => {
    await render(payments())
    expect(emailTrigger().classList).toContain('-ml-3')
    const before = emailTrigger().querySelector('svg')!.innerHTML
    await sortBy('Email', 'Desc')
    expect(emailTrigger().querySelector('svg')!.innerHTML).not.toBe(before)
    expect(cellTexts(3)[0]).toBe('Silas22@example.com')
  })

  it('hides a column from its header menu', async () => {
    await render(payments())
    await sortBy('Email', 'Desc')
    await openHeaderMenu('Email')
    const hide = await waitForText('[data-slot="dropdown-menu-item"]', 'Hide')
    await interact(() => hide.click())
    expect(headers()).toEqual(['', 'Status', 'Amount'])
  })

  it('renders the title alone for a column that cannot sort', async () => {
    const helper2 = createDataTableColumnHelper<Payment>()
    const fixed = helper2.columns([
      helper2.accessor('email', {
        enableSorting: false,
        header: ({ column }) =>
          flexRenderComponent(DataTableColumnHeader, { inputs: { column, title: 'Email' } }),
      }),
    ])
    @Component({
      selector: 'ui-fixed',
      imports: [DataTable],
      template: `<div uiDataTable [table]="table" aria-label="Payments"></div>`,
    })
    class Fixed {
      readonly table = useDataTable(() => ({ columns: fixed, data, enableRowSelection: false }))
    }
    await render(Fixed)
    const header = slot('data-table-column-header')!
    expect(header.textContent?.trim()).toBe('Email')
    expect(header.querySelector('button')).toBe(null)
    expect(header.getAttribute('class') ?? '').toBe('')
  })

  it('filters the rows by the email column and shows "No results." when none match', async () => {
    await render(payments())
    const input = document.querySelector<HTMLInputElement>('[data-slot="input"]')!
    await type(input, 'example.com')
    expect(rows()).toHaveLength(5)
    await type(input, 'abe')
    expect(cellTexts(3)).toEqual(['Abe45@example.com'])
    await type(input, 'nobody')
    expect(rows()).toHaveLength(1)
    const empty = rows()[0].cells[0]
    expect(empty.textContent?.trim()).toBe('No results.')
    expect(empty.colSpan).toBe(4)
    expect(empty.classList).toContain('h-24')
    expect(empty.classList).toContain('text-center')
  })

  it('paginates with the next, previous, last and first page buttons', async () => {
    await render(payments(2))
    expect(page().textContent?.trim()).toBe('Page 1 of 3')
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Abe45@example.com'])
    expect(button('Go to previous page').getAttribute('aria-disabled')).toBe('true')
    await interact(() => button('Go to next page').click())
    expect(cellTexts(3)).toEqual(['Monserrat44@example.com', 'Silas22@example.com'])
    expect(page().textContent?.trim()).toBe('Page 2 of 3')
    await interact(() => button('Go to previous page').click())
    expect(page().textContent?.trim()).toBe('Page 1 of 3')
    // From the first page, "last" skips a page that "next" would not.
    await interact(() => button('Go to last page').click())
    expect(cellTexts(3)).toEqual(['carmella@example.com'])
    expect(button('Go to next page').getAttribute('aria-disabled')).toBe('true')
    await interact(() => button('Go to previous page').click())
    expect(page().textContent?.trim()).toBe('Page 2 of 3')
    await interact(() => button('Go to last page').click())
    // From the last page, "first" skips a page that "previous" would not.
    await interact(() => button('Go to first page').click())
    expect(page().textContent?.trim()).toBe('Page 1 of 3')
    expect(cellTexts(3)).toEqual(['ken99@example.com', 'Abe45@example.com'])
  })

  it('keeps focus on Next after pressing it until the last page', async () => {
    await render(payments(2))
    const input = document.querySelector<HTMLInputElement>('[data-slot="input"]')!
    const next = button('Go to next page')
    await interact(() => input.focus())
    expect(document.activeElement).toBe(input)
    await interact(() => next.focus())
    await interact(() => next.click())
    await interact(() => next.click())
    expect(page().textContent?.trim()).toBe('Page 3 of 3')
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(next.hasAttribute('disabled')).toBe(false)
    expect(document.activeElement).toBe(next)
  })

  it('changes the page size from "Rows per page"', async () => {
    await render(payments(2))
    expect(rows()).toHaveLength(2)
    const trigger = document.querySelector<HTMLElement>('[aria-label="Rows per page"]')!
    expect(trigger.classList).toContain('w-[70px]')
    expect(trigger.textContent?.trim()).toBe('2')
    await interact(() => trigger.click())
    const ten = await waitForText('[data-slot="select-item"]', '10')
    await interact(() => ten.click())
    expect(rows()).toHaveLength(5)
    expect(document.body.textContent).toContain('Page 1 of 1')
  })

  it('selects a row from its checkbox and counts it', async () => {
    await render(payments())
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
    await render(payments())
    const all = document.querySelector<HTMLElement>('[aria-label="Select all"]')!
    expect(all.getAttribute('aria-checked')).toBe('false')
    await interact(() => all.click())
    expect(rows().every((row) => row.getAttribute('data-state') === 'selected')).toBe(true)
    expect(all.getAttribute('aria-checked')).toBe('true')
    expect(slot('data-table-pagination')!.textContent).toContain('5 of 5 row(s) selected.')
  })

  it('hides and shows a column from the view options', async () => {
    await render(payments())
    const trigger = button('View')
    expect(trigger.classList).toContain('ml-auto')
    await interact(() => trigger.click())
    await waitForText('[data-slot="dropdown-menu-checkbox-item"]', 'status')
    const items = [...document.querySelectorAll('[data-slot="dropdown-menu-checkbox-item"]')]
    // The select column cannot hide, so only the data columns are listed.
    expect(items.map((item) => item.textContent?.trim())).toEqual(['status', 'email', 'amount'])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'status').click())
    expect(headers()).toEqual(['', 'Email', 'Amount'])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'status').click())
    expect(document.querySelectorAll('thead th')).toHaveLength(4)
  })

  it('renders the Data Table parts in table mode, the row header a th of the rowHeader column', async () => {
    await render(payments())
    const table = slot('table')!
    expect(table.tagName).toBe('TABLE')
    expect(table.getAttribute('role')).toBe('table')
    expect(table.getAttribute('aria-label')).toBe('Payments')
    expect(slot('data-table')!.hasAttribute('aria-label')).toBe(false)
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
    expect(classes(cells[2])).toEqual(
      classesOf(cn(tableCellClassName, styles.dataTableRowHeaderClassName)),
    )
    expect(table.querySelector('td[tabindex], th[tabindex]')).toBe(null)
  })

  it('names each row checkbox "Select" and its row header', async () => {
    await render(payments())
    const checkbox = rows()[0].querySelector<HTMLElement>('[role="checkbox"]')!
    expect(checkbox.getAttribute('data-slot')).toBe('data-table-row-checkbox')
    expect(classes(checkbox)).toEqual(
      classesOf(cn(checkboxClassName, styles.dataTableCheckboxClassName)),
    )
    const names = checkbox
      .getAttribute('aria-labelledby')!
      .split(' ')
      .map((id) => {
        const element = document.getElementById(id)!
        return element === checkbox
          ? checkbox.getAttribute('aria-label')
          : element.textContent?.trim()
      })
    expect(names).toEqual(['Select', 'ken99@example.com'])
  })

  it('sets aria-sort on the header TanStack sorts by, from its menu', async () => {
    await render(payments())
    expect(headerCells().some((th) => th.hasAttribute('aria-sort'))).toBe(false)
    await sortBy('Amount', 'Desc')
    expect(headerCells()[3].getAttribute('aria-sort')).toBe('descending')
    await sortBy('Email', 'Asc')
    expect(headerCells()[3].hasAttribute('aria-sort')).toBe(false)
    expect(headerCells()[2].getAttribute('aria-sort')).toBe('ascending')
    expect(slot('table')!.hasAttribute('data-sorted')).toBe(true)
  })

  it('selects a range of rows with Shift on a row checkbox', async () => {
    await render(payments())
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
    await render(payments(2))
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
    await render(payments())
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
