import { afterEach, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry, stripHeader } from '../../scripts/build-registry.ts'
import { checkboxClassName } from '../../styles/checkbox.ts'
import * as styles from '../../styles/data-table.ts'
import { tableCellClassName, tableRowClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import DataTableFixedFixture from './fixtures/DataTableFixedFixture.svelte'
import DataTablePaymentsFixture, { data } from './fixtures/DataTablePaymentsFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

// test/react/data-table.test.tsx over the Svelte item: shadcn's payments example.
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

async function type(input: HTMLInputElement, value: string) {
  await interact(() => {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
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

async function sortBy(title: string, direction: 'Asc' | 'Desc') {
  const header = byText('[data-slot="data-table-column-header"]', title)
  await interact(() => header.querySelector('button')!.click())
  await interact(() => byText('[data-slot="dropdown-menu-item"]', direction).click())
}

const headerCells = () => [...document.querySelectorAll('thead th')]
const selectAllBox = () => document.querySelector<HTMLElement>('[aria-label="Select all"]')!

describe('DataTable', () => {
  it('renders the bordered table, a header per column and a row per payment', async () => {
    await mount(DataTablePaymentsFixture)
    const table = slot('data-table')!
    expect(table.className).toBe(cn(styles.dataTableClassName))
    expect(table.querySelector('[data-slot="table"]')).not.toBe(null)
    expect(headers()).toEqual(['', 'Status', 'Email', 'Amount'])
    expect(cellTexts(3)).toEqual(data.map((payment) => payment.email))
    expect(rows()[0].className).toBe(cn(tableRowClassName))
  })

  it('sorts a column from its header menu, descending and then ascending', async () => {
    await mount(DataTablePaymentsFixture)
    expect(cellTexts(4)).toEqual(['316', '242', '837', '874', '721'])
    await sortBy('Amount', 'Desc')
    expect(cellTexts(4)).toEqual(['874', '837', '721', '316', '242'])
    await sortBy('Amount', 'Asc')
    expect(cellTexts(4)).toEqual(['242', '316', '721', '837', '874'])
  })

  it('shows the sort direction on the header trigger', async () => {
    await mount(DataTablePaymentsFixture)
    expect(emailTrigger().className).toContain('-ml-3')
    const before = emailTrigger().innerHTML
    await sortBy('Email', 'Desc')
    expect(emailTrigger().innerHTML).not.toBe(before)
    expect(cellTexts(3)[0]).toBe('Silas22@example.com')
  })

  it('hides a column from its header menu', async () => {
    await mount(DataTablePaymentsFixture)
    await sortBy('Email', 'Desc')
    const header = byText('[data-slot="data-table-column-header"]', 'Email')
    await interact(() => header.querySelector('button')!.click())
    await interact(() => byText('[data-slot="dropdown-menu-item"]', 'Hide').click())
    expect(headers()).toEqual(['', 'Status', 'Amount'])
  })

  it('renders the title alone for a column that cannot sort', async () => {
    await mount(DataTableFixedFixture)
    const header = slot('data-table-column-header')!
    expect(header.textContent?.trim()).toBe('Email')
    expect(header.querySelector('button')).toBe(null)
  })

  it('filters the rows by the email column and shows "No results." when none match', async () => {
    await mount(DataTablePaymentsFixture)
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
    expect(empty.className).toContain('h-24 text-center')
  })

  it('paginates with the next, previous, last and first page buttons', async () => {
    await mount(DataTablePaymentsFixture, { pageSize: 2 })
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
    await mount(DataTablePaymentsFixture, { pageSize: 2 })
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
    await mount(DataTablePaymentsFixture, { pageSize: 2 })
    expect(rows()).toHaveLength(2)
    const trigger = document.querySelector<HTMLElement>('[aria-label="Rows per page"]')!
    expect(trigger.className).toContain('w-[70px]')
    await interact(() => trigger.click())
    await interact(() => byText('[data-slot="select-item"]', '10').click())
    expect(rows()).toHaveLength(5)
    expect(document.body.textContent).toContain('Page 1 of 1')
  })

  it('selects a row from its checkbox and counts it', async () => {
    await mount(DataTablePaymentsFixture)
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
    await mount(DataTablePaymentsFixture)
    const all = document.querySelector<HTMLElement>('[aria-label="Select all"]')!
    expect(all.getAttribute('aria-checked')).toBe('false')
    await interact(() => all.click())
    expect(rows().every((row) => row.getAttribute('data-state') === 'selected')).toBe(true)
    expect(all.getAttribute('aria-checked')).toBe('true')
    expect(slot('data-table-pagination')!.textContent).toContain('5 of 5 row(s) selected.')
  })

  it('hides and shows a column from the view options', async () => {
    await mount(DataTablePaymentsFixture)
    const trigger = button('View')
    expect(trigger.className).toContain('ml-auto')
    await interact(() => trigger.click())
    const items = [...document.querySelectorAll('[data-slot="dropdown-menu-checkbox-item"]')]
    // The select column cannot hide, so only the data columns are listed.
    expect(items.map((item) => item.textContent?.trim())).toEqual(['status', 'email', 'amount'])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'status').click())
    expect(headers()).toEqual(['', 'Email', 'Amount'])
    await interact(() => byText('[data-slot="dropdown-menu-checkbox-item"]', 'status').click())
    expect(document.querySelectorAll('thead th')).toHaveLength(4)
  })

  it('renders the Data Table parts in table mode, the row header a th of the rowHeader column', async () => {
    await mount(DataTablePaymentsFixture)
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
    await mount(DataTablePaymentsFixture)
    const checkbox = rows()[0].querySelector<HTMLElement>('[role="checkbox"]')!
    expect(checkbox.getAttribute('data-slot')).toBe('data-table-row-checkbox')
    expect(checkbox.className).toBe(cn(checkboxClassName, styles.dataTableCheckboxClassName))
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
    await mount(DataTablePaymentsFixture)
    expect(headerCells().some((th) => th.hasAttribute('aria-sort'))).toBe(false)
    await sortBy('Amount', 'Desc')
    expect(headerCells()[3].getAttribute('aria-sort')).toBe('descending')
    await sortBy('Email', 'Asc')
    expect(headerCells()[3].hasAttribute('aria-sort')).toBe(false)
    expect(headerCells()[2].getAttribute('aria-sort')).toBe('ascending')
    expect(slot('table')!.hasAttribute('data-sorted')).toBe(true)
  })

  it('selects a range of rows with Shift on a row checkbox', async () => {
    await mount(DataTablePaymentsFixture)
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
    await mount(DataTablePaymentsFixture, { pageSize: 2 })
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
    await mount(DataTablePaymentsFixture)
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

describe('the emitted Svelte data-table item', () => {
  const item = buildRegistry({ entries: registry }).items.svelte!['data-table']
  const file = (name: string) =>
    stripHeader(item.files!.find((entry) => entry.target === `@ui/data-table/${name}`)!.content)

  it('pins TanStack Table for Svelte, depends on Pagination and the items its parts render', () => {
    expect(item.dependencies).toEqual(['@hamur/ui-svelte', '@tanstack/svelte-table@9.3.1'])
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

  it('keeps the features and the hook in index.ts and imports the sibling items', () => {
    const index = file('index.ts')
    expect(index).toContain("from '@tanstack/svelte-table'")
    expect(index).toContain('createTableHook({ features: dataTableFeatures })')
    const pagination = file('data-table-pagination.svelte')
    expect(pagination).toContain("import { Button } from '@/components/ui/button'")
    expect(pagination).toContain("from '@/components/ui/select'")
    expect(pagination).not.toContain('../../styles/')
  })
})
