import { Component, computed, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { DataTableParts } from '../../angular/data-table/data-table.ts'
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
import { columns, payments, view, type PaymentSort } from '../data-table-fixture.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const template = `
  <input data-slot="filter" [value]="query()" (input)="filter($event)" />
  <div
    uiDataTableViewOptions
    [columns]="columns"
    [visible]="visible()"
    (visibleChange)="visible.set($event)"
  ></div>
  <div uiDataTableContainer>
    <table
      uiDataTable
      aria-label="Payments"
      selectable
      multiple
      [value]="selected()"
      [sort]="sort()"
      (valueChange)="selected.set($event.value)"
      (sortChange)="sort.set($event.value)"
    >
      <caption uiDataTableCaption>Payments</caption>
      <thead uiDataTableHeader>
        <tr uiDataTableRow>
          <th uiDataTableColumnHeader><button uiDataTableSelectAllCheckbox></button></th>
          @if (visible().includes('status')) {
            <th uiDataTableColumnHeader>Status</th>
          }
          @if (visible().includes('email')) {
            <th uiDataTableColumnHeader column="email">
              <button uiDataTableSortTrigger>Email</button>
            </th>
          }
          @if (visible().includes('amount')) {
            <th uiDataTableColumnHeader column="amount">
              <button uiDataTableSortTrigger>Amount</button>
            </th>
          }
        </tr>
      </thead>
      <tbody uiDataTableBody>
        @for (payment of current().rows; track payment.id) {
          <tr uiDataTableRow [value]="payment.id">
            <td uiDataTableCell><button uiDataTableRowCheckbox></button></td>
            @if (visible().includes('status')) {
              <td uiDataTableCell>{{ payment.status }}</td>
            }
            @if (visible().includes('email')) {
              <th uiDataTableRowHeader>{{ payment.email }}</th>
            }
            @if (visible().includes('amount')) {
              <td uiDataTableCell>{{ payment.amount }}</td>
            }
          </tr>
        }
        <tr uiDataTableEmpty [colSpan]="visible().length + 1">No results.</tr>
      </tbody>
      <tfoot uiDataTableFooter>
        <tr uiDataTableRow>
          <td uiDataTableCell [colSpan]="visible().length + 1">Total {{ total }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
  <nav
    uiDataTablePagination
    [itemCount]="current().filtered.length"
    [pageSize]="pageSize()"
    [pageSizeOptions]="[2, 10]"
    [value]="page()"
    (valueChange)="page.set($event.value)"
    (pageSizeChange)="changePageSize($event.pageSize)"
  >
    <span selection>{{ selected().length }} of {{ current().filtered.length }} row(s) selected.</span>
  </nav>
`

let hosts = 0

/** The payments page with `pageSize` rows per page, as React's `<Payments pageSize={…} />`. */
function paymentsPage(pageSize = 10): Type<object> {
  hosts += 1
  return Component({
    selector: `ui-payments-${hosts}`,
    imports: [...DataTableParts],
    template,
  })(
    class {
      readonly columns = columns
      readonly total = payments.length
      readonly query = signal('')
      readonly sort = signal<PaymentSort>(null)
      readonly visible = signal(columns.map((column) => column.value))
      readonly selected = signal<string[]>([])
      readonly page = signal(1)
      readonly pageSize = signal(pageSize)
      readonly current = computed(() =>
        view(this.query(), this.sort(), this.page(), this.pageSize()),
      )

      filter(event: Event) {
        this.query.set((event.target as HTMLInputElement).value)
        this.page.set(1)
      }

      changePageSize(size: number) {
        this.pageSize.set(size)
        this.page.set(1)
      }
    },
  ) as Type<object>
}

const rows = () => [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')]

/** The text of one column (1-based, the select column is 1) in each body row. */
const cellTexts = (index: number) => rows().map((row) => row.cells[index - 1]?.textContent?.trim())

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

/** Runs `action`, then lets Angular and the popups settle. */
async function interact(action: () => void) {
  action()
  for (let i = 0; i < 3; i += 1) {
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function change(element: HTMLInputElement | HTMLSelectElement, value: string) {
  await interact(() => {
    element.value = value
    element.dispatchEvent(
      new Event(element instanceof HTMLInputElement ? 'input' : 'change', { bubbles: true }),
    )
  })
}

const page = () =>
  [...pagination().querySelectorAll('*')]
    .find(
      (element) =>
        /^Page \d+ of \d+$/.test(element.textContent?.trim() ?? '') &&
        element.children.length === 0,
    )!
    .textContent!.trim()

const merged: Type<object> = Component({
  selector: 'ui-payments-merged',
  imports: [...DataTableParts],
  template: `
    <table uiDataTable aria-label="Merged" class="mt-7">
      <tbody uiDataTableBody class="mt-8">
        <tr uiDataTableRow class="mt-9">
          <td uiDataTableCell class="mt-10">x</td>
        </tr>
      </tbody>
    </table>
  `,
})(class {}) as Type<object>

describe('DataTable', () => {
  it('renders the table in its bordered scrolling container, with every part styled', async () => {
    await render(paymentsPage())
    const container = slot('data-table-container')!
    expect(classes(container)).toEqual(classesOf(styles.dataTableClassName))
    const table = slot('data-table')!
    expect(table.tagName).toBe('TABLE')
    expect(table.parentElement).toBe(container)
    expect(classes(table)).toEqual(classesOf(tableClassName))
    expect(table.getAttribute('aria-label')).toBe('Payments')
    expect(classes(slot('data-table-caption')!)).toEqual(
      classesOf(styles.dataTableCaptionClassName),
    )
    expect(classes(slot('data-table-header')!)).toEqual(classesOf(tableHeaderClassName))
    expect(classes(slot('data-table-body')!)).toEqual(classesOf(tableBodyClassName))
    expect(classes(slot('data-table-footer')!)).toEqual(classesOf(tableFooterClassName))
    expect(classes(rows()[0])).toEqual(
      classesOf(cn(tableRowClassName, styles.dataTableRowClassName)),
    )
    expect(classes(headerCells()[1])).toEqual(classesOf(tableHeadClassName))
    expect(classes(rows()[0].cells[1])).toEqual(classesOf(tableCellClassName))
    expect(classes(rows()[0].cells[2])).toEqual(
      classesOf(cn(tableCellClassName, styles.dataTableRowHeaderClassName)),
    )
    expect(cellTexts(3)).toEqual(payments.map((payment) => payment.email))
  })

  it('merges class after the classes of the table and its parts', async () => {
    await render(merged)
    expect(classes(slot('data-table')!)).toEqual(classesOf(cn(tableClassName, 'mt-7')))
    expect(classes(slot('data-table-body')!)).toEqual(classesOf(cn(tableBodyClassName, 'mt-8')))
    expect(classes(slot('data-table-cell')!)).toEqual(classesOf(cn(tableCellClassName, 'mt-10')))
  })

  it('sorts a column from its trigger: ascending, descending, then unsorted', async () => {
    await render(paymentsPage())
    expect(classes(trigger('Amount'))).toContain('-ms-3')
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
    await render(paymentsPage())
    const icons = [...trigger('Email').querySelectorAll('svg')].map((svg) =>
      svg.getAttribute('class'),
    )
    expect(icons).toEqual([
      styles.dataTableSortUnsortedClassName,
      styles.dataTableSortAscendingClassName,
      styles.dataTableSortDescendingClassName,
    ])
    const indicator = trigger('Email').querySelector('[data-slot="data-table-sort-indicator"]')!
    expect(classes(indicator)).toEqual(classesOf(styles.dataTableSortIndicatorClassName))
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
    await render(paymentsPage())
    const input = slot('filter') as HTMLInputElement
    await change(input, 'abe')
    expect(cellTexts(3)).toEqual(['Abe45@example.com'])
    await change(input, 'nobody')
    expect(rows()).toHaveLength(1)
    const empty = rows()[0].cells[0]
    expect(empty.textContent).toBe('No results.')
    expect(empty.colSpan).toBe(4)
    expect(classes(empty)).toEqual(
      classesOf(cn(tableCellClassName, styles.dataTableEmptyClassName)),
    )
    expect(slot('data-table')!.hasAttribute('data-empty')).toBe(true)
  })

  it("pages the app's rows with the first, previous, next and last buttons", async () => {
    await render(paymentsPage(2))
    expect(classes(pagination())).toEqual(classesOf(styles.dataTablePaginationClassName))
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
    await render(paymentsPage(2))
    const next = button('Go to next page')
    await interact(() => next.focus())
    await interact(() => next.click())
    await interact(() => next.click())
    expect(page()).toBe('Page 3 of 3')
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(next)
  })

  it('changes the page size from the native "Rows per page" select', async () => {
    await render(paymentsPage(2))
    const select = pagination().querySelector('select')!
    expect(classes(select)).toEqual(classesOf(styles.dataTablePaginationPageSizeSelectClassName))
    expect([...select.options].map((option) => option.value)).toEqual(['2', '10'])
    expect(rows()).toHaveLength(2)
    await change(select, '10')
    expect(rows()).toHaveLength(5)
    expect(page()).toBe('Page 1 of 1')
  })

  it('selects rows from their checkboxes and shows the count in the selection slot', async () => {
    await render(paymentsPage())
    expect(pagination().textContent).toContain('0 of 5 row(s) selected.')
    const checkbox = rows()[1].querySelector<HTMLElement>('[role="checkbox"]')!
    expect(classes(checkbox)).toEqual(
      classesOf(cn(checkboxClassName, styles.dataTableCheckboxClassName)),
    )
    expect(rows()[1].hasAttribute('data-selected')).toBe(false)
    await interact(() => checkbox.click())
    expect(rows()[1].hasAttribute('data-selected')).toBe(true)
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(pagination().textContent).toContain('1 of 5 row(s) selected.')
    expect(selectAll().getAttribute('aria-checked')).toBe('mixed')
  })

  it('selects every row of the page from the header checkbox', async () => {
    await render(paymentsPage())
    expect(selectAll().getAttribute('aria-checked')).toBe('false')
    await interact(() => selectAll().click())
    expect(rows().every((row) => row.hasAttribute('data-selected'))).toBe(true)
    expect(selectAll().getAttribute('aria-checked')).toBe('true')
    expect(pagination().textContent).toContain('5 of 5 row(s) selected.')
  })

  it('names each row checkbox "Select" and its row header', async () => {
    await render(paymentsPage())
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
    await render(paymentsPage())
    const open = button('View')
    expect(classes(open)).toContain('ms-auto')
    await interact(() => open.click())
    const items = () => [...document.querySelectorAll('[data-slot="dropdown-menu-checkbox-item"]')]
    expect(items().map((item) => item.textContent?.trim())).toEqual(['Status', 'Email', 'Amount'])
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
