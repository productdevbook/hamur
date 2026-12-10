import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import DataTableAuditFixture from './fixtures/DataTableAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(DataTableAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    get,
    root: () => get('root'),
    row: (person: string) => get(`row-${person}`),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(element: HTMLElement) {
      element.click()
      await settle()
    },
    async key(element: HTMLElement, key: string, init: KeyboardEventInit = {}) {
      element.focus()
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

const SELECTABLE = { selectable: true, multiple: true }

describe('DataTable: structure', () => {
  it('renders a native table with its caption, sections, rows and cells', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('TABLE')
    expect(view.root().getAttribute('role')).toBe('table')
    expect(view.get('caption').tagName).toBe('CAPTION')
    expect(view.get('caption').getAttribute('role')).toBe('caption')
    expect(view.get('header').tagName).toBe('THEAD')
    expect(view.get('body').tagName).toBe('TBODY')
    expect(view.get('footer').tagName).toBe('TFOOT')
    for (const section of ['header', 'body', 'footer']) {
      expect(view.get(section).getAttribute('role')).toBe('rowgroup')
    }
    expect(view.row('ada').tagName).toBe('TR')
    expect(view.row('ada').getAttribute('role')).toBe('row')
    expect(view.get('head-name').tagName).toBe('TH')
    expect(view.get('head-name').getAttribute('role')).toBe('columnheader')
    expect(view.get('name-ada').tagName).toBe('TH')
    expect(view.get('name-ada').getAttribute('role')).toBe('rowheader')
    expect(view.get('role-ada').tagName).toBe('TD')
    expect(view.get('role-ada').getAttribute('role')).toBe('cell')
    expect(view.get('role-ada').hasAttribute('tabindex')).toBe(false)
  })

  it('names the table by its Caption, and by aria-label when it has one', async () => {
    const view = await render()
    expect(view.get('caption').id).not.toBe('')
    expect(view.root().getAttribute('aria-labelledby')).toBe(view.get('caption').id)
    await view.update({ root: { 'aria-label': 'Mine' } })
    expect(view.root().getAttribute('aria-label')).toBe('Mine')
    expect(view.root().hasAttribute('aria-labelledby')).toBe(false)
  })

  it('takes the Caption id the author gives', async () => {
    const view = await render({ caption: { id: 'mine' } })
    expect(view.get('caption').id).toBe('mine')
    expect(view.root().getAttribute('aria-labelledby')).toBe('mine')
  })

  it('renders a status region as the next sibling of the table', async () => {
    const view = await render()
    const status = view.root().nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('renders the Empty row only while the body has no rows', async () => {
    const view = await render()
    expect(view.get('empty')).toBeNull()
    expect(view.root().hasAttribute('data-empty')).toBe(false)
    await view.update({ people: [] })
    expect(view.get('empty').tagName).toBe('TR')
    expect(view.get('empty').getAttribute('role')).toBe('row')
    expect(view.get('empty-cell').textContent).toBe('Nobody')
    expect(view.root().hasAttribute('data-empty')).toBe(true)
  })

  it('writes the Root state attributes', async () => {
    const view = await render({
      root: { grid: true, selectable: true, multiple: true, disabled: true },
    })
    const root = view.root()
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.hasAttribute('data-grid')).toBe(true)
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.getAttribute('aria-disabled')).toBe('true')
  })

  it('writes aria-colcount and aria-colindex from columnCount and columnIndex', async () => {
    const view = await render({ root: { columnCount: 3 } })
    expect(view.root().getAttribute('aria-colcount')).toBe('3')
    expect(view.get('head-name').getAttribute('aria-colindex')).toBe('1')
    expect(view.get('head-role').getAttribute('aria-colindex')).toBe('2')
    errors.splice(0)
  })
})

describe('DataTable: sorting', () => {
  it('sorts on a press of the SortTrigger and reports it with the trigger-press reason', async () => {
    const onSortChange = vi.fn()
    const view = await render({ root: { onSortChange } })
    const header = view.get('head-name')
    expect(header.hasAttribute('data-sortable')).toBe(true)
    expect(header.hasAttribute('aria-sort')).toBe(false)
    await view.click(view.get('sort-name'))
    expect(onSortChange).toHaveBeenCalledTimes(1)
    expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'ascending' })
    expect(onSortChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(header.getAttribute('aria-sort')).toBe('ascending')
    expect(header.getAttribute('data-sort-direction')).toBe('ascending')
    expect(view.get('sort-name').getAttribute('data-sort-direction')).toBe('ascending')
    expect(view.get('sort-indicator').getAttribute('data-sort-direction')).toBe('ascending')
    expect(view.root().hasAttribute('data-sorted')).toBe(true)
  })

  it('cycles ascending, descending and unsorted, or alternates with allowUnsorted off', async () => {
    const view = await render()
    await view.click(view.get('sort-name'))
    await view.click(view.get('sort-name'))
    expect(view.get('head-name').getAttribute('aria-sort')).toBe('descending')
    await view.click(view.get('sort-name'))
    expect(view.get('head-name').hasAttribute('aria-sort')).toBe(false)
    expect(view.root().hasAttribute('data-sorted')).toBe(false)
    await view.update({ root: { allowUnsorted: false, defaultSort: undefined } })
    await view.click(view.get('sort-name'))
    await view.click(view.get('sort-name'))
    await view.click(view.get('sort-name'))
    expect(view.get('head-name').getAttribute('aria-sort')).toBe('ascending')
  })

  it('starts from defaultSort and keeps a controlled sort until the app changes it', async () => {
    const onSortChange = vi.fn()
    const first = await render({
      root: { defaultSort: { column: 'name', direction: 'descending' } },
    })
    expect(first.get('head-name').getAttribute('aria-sort')).toBe('descending')
    const view = await render({
      root: { sort: { column: 'name', direction: 'ascending' }, onSortChange },
    })
    await view.click(view.get('sort-name'))
    expect(onSortChange).toHaveBeenCalledTimes(1)
    expect(view.get('head-name').getAttribute('aria-sort')).toBe('ascending')
    await view.update({ root: { sort: null, onSortChange } })
    expect(view.get('head-name').hasAttribute('aria-sort')).toBe(false)
  })

  it('starts the first press in firstDirection', async () => {
    const onSortChange = vi.fn()
    const view = await render({
      root: { onSortChange },
      sortTrigger: { firstDirection: 'descending' },
    })
    await view.click(view.get('sort-name'))
    expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'descending' })
  })

  it('does not sort with a disabled SortTrigger or a disabled table', async () => {
    const onSortChange = vi.fn()
    const view = await render({ root: { onSortChange }, sortTrigger: { disabled: true } })
    expect(view.get('sort-name').hasAttribute('data-disabled')).toBe(true)
    await view.click(view.get('sort-name'))
    expect(onSortChange).not.toHaveBeenCalled()
    await view.update({ root: { onSortChange, disabled: true }, sortTrigger: {} })
    await view.click(view.get('sort-name'))
    expect(onSortChange).not.toHaveBeenCalled()
  })

  it('announces a sort in the status region', async () => {
    const view = await render()
    await view.click(view.get('sort-name'))
    const status = view.root().nextElementSibling as HTMLElement
    await vi.waitFor(() => expect(status.textContent).toContain('Name'))
    expect(status.textContent).toContain('ascending')
  })
})

describe('DataTable: selection', () => {
  it('selects a row with its RowCheckbox and reports the value', async () => {
    const onValueChange = vi.fn()
    const view = await render({ checkboxes: true, root: { ...SELECTABLE, onValueChange } })
    const checkbox = view.get('check-ada')
    expect(checkbox.tagName).toBe('SPAN')
    expect(checkbox.getAttribute('role')).toBe('checkbox')
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
    expect(checkbox.getAttribute('aria-label')).toBe('Select')
    expect(checkbox.getAttribute('aria-labelledby')).toBe(
      `${checkbox.id} ${view.get('name-ada').id}`,
    )
    expect(checkbox.getAttribute('tabindex')).toBe('0')
    await view.click(checkbox)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['ada'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(checkbox.hasAttribute('data-checked')).toBe(true)
    expect(view.row('ada').hasAttribute('data-selected')).toBe(true)
    expect(view.get('name-ada').hasAttribute('data-selected')).toBe(true)
    expect(view.get('role-ada').hasAttribute('data-selected')).toBe(true)
    expect(view.row('ada').hasAttribute('aria-selected')).toBe(false)
  })

  it('shows the CheckboxIndicator while its checkbox is checked and removes it afterwards', async () => {
    const view = await render({ checkboxes: true, root: { ...SELECTABLE, defaultValue: ['ada'] } })
    const indicator = view.get('check-indicator-ada')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.hasAttribute('data-checked')).toBe(true)
    expect(view.get('check-indicator-grace')).toBeNull()
    await view.click(view.get('check-ada'))
    await vi.waitFor(() => expect(view.get('check-indicator-ada')).toBeNull())
  })

  it('keeps the CheckboxIndicator mounted with keepMounted', async () => {
    const view = await render({
      checkboxes: true,
      root: SELECTABLE,
      indicator: { keepMounted: true },
    })
    const indicator = view.get('select-all-indicator')
    expect(indicator.hasAttribute('data-unchecked')).toBe(true)
  })

  it('selects every row with the SelectAllCheckbox and marks it mixed for a partial selection', async () => {
    const onValueChange = vi.fn()
    const view = await render({ checkboxes: true, root: { ...SELECTABLE, onValueChange } })
    const all = view.get('select-all')
    expect(all.getAttribute('aria-label')).toBe('Select all')
    await view.click(view.get('check-ada'))
    expect(all.getAttribute('aria-checked')).toBe('mixed')
    expect(all.hasAttribute('data-indeterminate')).toBe(true)
    await view.click(all)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['ada', 'grace', 'linus'])
    expect(all.getAttribute('aria-checked')).toBe('true')
    await view.click(all)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual([])
  })

  it('toggles a checkbox with Space unless it renders a native button', async () => {
    const onValueChange = vi.fn()
    const view = await render({ checkboxes: true, root: { ...SELECTABLE, onValueChange } })
    await view.key(view.get('check-grace'), ' ')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueChange.mock.calls[0][0]).toEqual(['grace'])
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      checkboxes: true,
      root: { ...SELECTABLE, value: ['ada'], onValueChange },
    })
    await view.click(view.get('check-grace'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('check-grace').getAttribute('aria-checked')).toBe('false')
    await view.update({ root: { ...SELECTABLE, value: ['ada', 'grace'], onValueChange } })
    expect(view.get('check-grace').getAttribute('aria-checked')).toBe('true')
  })

  it('selects a row with a press when selectOnPress is on and marks it in grid mode', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { grid: true, selectable: true, selectOnPress: true, onValueChange },
    })
    expect(view.row('ada').getAttribute('aria-selected')).toBe('false')
    await view.click(view.get('role-ada'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('ada')
    expect(view.row('ada').getAttribute('aria-selected')).toBe('true')
  })

  it('does not select a disabled row or in a disabled table', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      checkboxes: true,
      root: { ...SELECTABLE, onValueChange },
      row: { disabled: true },
    })
    expect(view.get('check-ada').getAttribute('aria-disabled')).toBe('true')
    expect(view.row('ada').hasAttribute('data-disabled')).toBe(true)
    await view.click(view.get('check-ada'))
    expect(onValueChange).not.toHaveBeenCalled()
    await view.update({ row: {}, root: { ...SELECTABLE, onValueChange, disabled: true } })
    await view.click(view.get('check-ada'))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe('DataTable: grid', () => {
  it('writes the grid roles and makes a cell its own focus target', async () => {
    const view = await render({ root: { grid: true } })
    expect(view.root().getAttribute('role')).toBe('grid')
    expect(view.get('role-ada').getAttribute('role')).toBe('gridcell')
    expect(view.get('role-ada').hasAttribute('tabindex')).toBe(true)
    expect(view.get('name-ada').getAttribute('aria-labelledby')).toBeNull()
    expect(view.row('ada').getAttribute('aria-labelledby')).toBe(view.get('name-ada').id)
  })

  it('moves focus between cells with the arrow keys and highlights the cell', async () => {
    const view = await render({ root: { grid: true } })
    await view.key(view.get('role-ada'), 'ArrowDown')
    expect(document.activeElement).toBe(view.get('role-grace'))
    expect(view.get('role-grace').hasAttribute('data-highlighted')).toBe(true)
    expect(view.get('role-grace').getAttribute('tabindex')).toBe('0')
    await view.key(view.get('role-grace'), 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('name-grace'))
    await view.key(view.get('name-grace'), 'ArrowUp')
    expect(document.activeElement).toBe(view.get('name-ada'))
    expect(view.row('ada').hasAttribute('data-highlighted')).toBe(true)
  })

  it('calls onAction with Enter on a cell without controls', async () => {
    const onAction = vi.fn()
    const view = await render({ root: { grid: true }, row: { onAction } })
    await view.key(view.get('role-ada'), 'Enter')
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('leaves the table keys alone in table mode', async () => {
    const view = await render()
    await view.key(view.get('role-ada'), 'ArrowDown')
    expect(document.activeElement).not.toBe(view.get('role-grace'))
  })
})

describe('DataTable: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({
      checkboxes: true,
      root: SELECTABLE,
      indicator: { keepMounted: true },
    })
    const refs = view.seen.refs as Record<string, HTMLElement | null>
    expect(refs.root).toBe(view.root())
    expect(refs.caption).toBe(view.get('caption'))
    expect(refs.header).toBe(view.get('header'))
    expect(refs.body).toBe(view.get('body'))
    expect(refs.footer).toBe(view.get('footer'))
    expect(refs.columnHeader).toBe(view.get('head-name'))
    expect(refs.sortTrigger).toBe(view.get('sort-name'))
    expect(refs.sortIndicator).toBe(view.get('sort-indicator'))
    expect(refs.selectAll).toBe(view.get('select-all'))
    expect(refs.indicator).toBe(view.get('select-all-indicator'))
    expect(refs.rowHeader?.tagName).toBe('TH')
    expect(refs.cell?.tagName).toBe('TD')
    expect(refs.rowCheckbox?.tagName).toBe('SPAN')
    expect(refs.row?.tagName).toBe('TR')
  })

  it('binds ref to the Empty row', async () => {
    const view = await render({ people: [] })
    expect((view.seen.refs as Record<string, HTMLElement | null>).empty).toBe(view.get('empty'))
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      checkboxes: true,
      root: {
        ...SELECTABLE,
        class: (state: any) => (state.sorted ? 'sorted' : 'plain'),
        style: 'color: red',
        title: 'Root',
        'data-extra': 'x',
      },
      row: { class: (state: any) => (state.selected ? 'picked' : 'free') },
      columnHeader: { class: (state: any) => `dir-${String(state.sortDirection)}` },
      rowCheckbox: { class: (state: any) => (state.checked ? 'on' : 'off') },
    })
    expect(view.root().className).toBe('plain')
    expect(view.root().style.color).toBe('red')
    expect(view.root().title).toBe('Root')
    expect(view.root().getAttribute('data-extra')).toBe('x')
    expect(view.row('ada').className).toBe('free')
    expect(view.get('head-name').className).toBe('dir-null')
    expect(view.get('check-ada').className).toBe('off')
    await view.click(view.get('check-ada'))
    expect(view.row('ada').className).toBe('picked')
    expect(view.get('check-ada').className).toBe('on')
    await view.click(view.get('sort-name'))
    expect(view.root().className).toBe('sorted')
    expect(view.get('head-name').className).toBe('dir-ascending')
  })

  it('renders parts through the render snippet with their props and state', async () => {
    const parts: [string, string][] = [
      ['root', 'root'],
      ['caption', 'caption'],
      ['row', 'row-ada'],
      ['columnHeader', 'head-name'],
      ['rowHeader', 'name-ada'],
      ['cell', 'role-ada'],
      ['sortTrigger', 'sort-name'],
      ['sortIndicator', 'sort-indicator'],
      ['rowCheckbox', 'check-ada'],
      ['selectAll', 'select-all'],
    ]
    for (const [part, id] of parts) {
      const view = await render({
        renderPart: part,
        checkboxes: true,
        root: SELECTABLE,
        ...(part === 'sortTrigger' ? { sortTrigger: { nativeButton: false } } : {}),
        ...(part === 'rowCheckbox' || part === 'selectAll'
          ? { rowCheckbox: { nativeButton: true }, selectAll: { nativeButton: true } }
          : {}),
      })
      const element = view.get(id)
      expect(element.tagName, part).toBe('I')
      expect(element.hasAttribute('data-rendered'), part).toBe(true)
    }
    errors.splice(0)
    const view = await render({ renderPart: 'row', checkboxes: true, root: SELECTABLE })
    expect(view.row('ada').getAttribute('role')).toBe('row')
    expect(view.row('ada').getAttribute('data-rendered')).toBe('false')
    await view.click(view.get('check-ada'))
    expect(view.row('ada').getAttribute('data-rendered')).toBe('true')
  })

  it('renders the Empty row and the CheckboxIndicator through the render snippet', async () => {
    const empty = await render({ renderPart: 'empty', people: [] })
    expect(empty.get('empty').tagName).toBe('I')
    expect(empty.get('empty').getAttribute('role')).toBe('row')
    const view = await render({
      renderPart: 'indicator',
      checkboxes: true,
      root: SELECTABLE,
      indicator: { keepMounted: true },
    })
    expect(view.get('select-all-indicator').tagName).toBe('I')
  })

  it('calls the author handlers beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const onSortChange = vi.fn()
    const view = await render({
      root: { onSortChange, onkeydown, grid: true },
      sortTrigger: { onclick },
    })
    await view.click(view.get('sort-name'))
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(onSortChange).toHaveBeenCalledTimes(1)
    await view.key(view.get('role-ada'), 'ArrowDown')
    expect(onkeydown).toHaveBeenCalled()
    expect(document.activeElement).toBe(view.get('role-grace'))
  })

  it('runs the author handler of a part before the part own', async () => {
    const order: string[] = []
    const view = await render({
      root: { onSortChange: () => order.push('sort') },
      sortTrigger: { onclick: () => order.push('author') },
    })
    await view.click(view.get('sort-name'))
    expect(order).toEqual(['author', 'sort'])
  })

  it('throws for a part outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(DataTableAuditFixture, { target: container, props: { variant: 'orphan' } }))
    }).toThrow(
      'Base UI: DataTableRootContext is missing. DataTable parts must be placed within <DataTable.Root>.',
    )
  })

  it('throws for a Row outside a section and a Cell outside a Row', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(DataTableAuditFixture, {
          target: container,
          props: { variant: 'row-outside-section' },
        }),
      )
    }).toThrow(
      'Base UI: DataTableSectionContext is missing. <DataTable.Row> must be placed within <DataTable.Header>, <DataTable.Body> or <DataTable.Footer>.',
    )
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(DataTableAuditFixture, { target: container, props: { variant: 'cell-outside-row' } }),
      )
    }).toThrow(
      'Base UI: DataTableRowContext is missing. <DataTable.Cell> must be placed within <DataTable.Row>.',
    )
  })

  it('throws for a SortTrigger outside a ColumnHeader and a CheckboxIndicator outside a checkbox', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(DataTableAuditFixture, {
          target: container,
          props: { variant: 'trigger-outside-header' },
        }),
      )
    }).toThrow(
      'Base UI: DataTableColumnHeaderContext is missing. <DataTable.SortTrigger> must be placed within <DataTable.ColumnHeader>.',
    )
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(DataTableAuditFixture, {
          target: container,
          props: { variant: 'indicator-outside' },
        }),
      )
    }).toThrow(
      'Base UI: DataTableCheckboxContext is missing. <DataTable.CheckboxIndicator> must be placed within <DataTable.RowCheckbox> or <DataTable.SelectAllCheckbox>.',
    )
  })
})

describe('DataTable: development warnings', () => {
  it('warns once when the table has no accessible name', async () => {
    await render({ withCaption: false })
    await new Promise((resolve) => setTimeout(resolve, 20))
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('A Data Table has no accessible name')
  })

  it('warns when a SortTrigger sits in a ColumnHeader with no column', async () => {
    await render({ columnHeader: { column: undefined } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('holding a <DataTable.SortTrigger> has no `column`')
  })

  it('warns when a SelectAllCheckbox is not in a multiple table', async () => {
    await render({ checkboxes: true, root: { selectable: true } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('needs <DataTable.Root multiple>'))).toBe(
      true,
    )
  })

  it('warns when a cell has no columnIndex in a table with columnCount', async () => {
    await render({ root: { columnCount: 3 } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('has no `columnIndex`'))).toBe(true)
  })

  it('warns when a virtualized table has no rows or a row has no index', async () => {
    await render({ root: { virtualized: true } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('needs `rows`'))).toBe(true)
    expect(messages.some((message) => message.includes('has no `index`'))).toBe(true)
  })

  it('warns when onAction is used outside grid mode', async () => {
    await render({ row: { onAction: () => {} } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('runs in grid mode only'))).toBe(true)
  })
})
