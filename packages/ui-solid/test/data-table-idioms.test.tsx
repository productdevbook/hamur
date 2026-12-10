import { Errored, For, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { DataTable } from '../src/data-table'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const status = (container: Element) => container.querySelector('[role="status"]')!
const ariaSelected = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>('tbody [role="row"]')]
    .filter((row) => row.getAttribute('aria-selected') === 'true')
    .map((row) => row.dataset.testid)
const dataSelected = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>('tbody tr')]
    .filter((row) => row.hasAttribute('data-selected'))
    .map((row) => row.dataset.testid)

const IDS = ['ada', 'bo', 'cy']
const NAMES: Record<string, string> = { ada: 'Ada', bo: 'Bo', cy: 'Cy' }

interface TableOptions {
  rows?: () => string[]
  checkboxes?: boolean
  selectAll?: boolean
  sortable?: boolean
  headerProps?: Record<string, Record<string, unknown>>
  rowProps?: (id: string) => Record<string, unknown>
  cellProps?: Record<string, unknown>
  footer?: boolean
  caption?: boolean
}

function table(rootProps: Record<string, unknown> = {}, options: TableOptions = {}) {
  const rows = options.rows ?? (() => IDS)
  return (
    <DataTable.Root data-testid="root" aria-label="People" {...rootProps}>
      {options.caption ? <DataTable.Caption data-testid="caption">People</DataTable.Caption> : null}
      <DataTable.Header data-testid="header">
        <DataTable.Row data-testid="header-row">
          {options.selectAll ? (
            <DataTable.ColumnHeader data-testid="head-select">
              <DataTable.SelectAllCheckbox data-testid="select-all">
                <DataTable.CheckboxIndicator data-testid="select-all-indicator">
                  x
                </DataTable.CheckboxIndicator>
              </DataTable.SelectAllCheckbox>
            </DataTable.ColumnHeader>
          ) : null}
          <DataTable.ColumnHeader
            data-testid="head-name"
            column="name"
            {...options.headerProps?.name}
          >
            {options.sortable ? (
              <DataTable.SortTrigger data-testid="sort-name">
                Name
                <DataTable.SortIndicator data-testid="sort-indicator-name" />
              </DataTable.SortTrigger>
            ) : (
              'Name'
            )}
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader data-testid="head-age" column="age">
            Age
          </DataTable.ColumnHeader>
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body data-testid="body">
        <For each={rows()}>
          {(id: string) => (
            <DataTable.Row value={id} data-testid={`row-${id}`} {...options.rowProps?.(id)}>
              {options.checkboxes ? (
                <DataTable.Cell>
                  <DataTable.RowCheckbox data-testid={`checkbox-${id}`}>
                    <DataTable.CheckboxIndicator data-testid={`indicator-${id}`}>
                      x
                    </DataTable.CheckboxIndicator>
                  </DataTable.RowCheckbox>
                </DataTable.Cell>
              ) : null}
              <DataTable.RowHeader data-testid={`rowheader-${id}`}>{NAMES[id]}</DataTable.RowHeader>
              <DataTable.Cell data-testid={`cell-${id}`} {...options.cellProps}>
                {id.length}
              </DataTable.Cell>
            </DataTable.Row>
          )}
        </For>
        <DataTable.Empty data-testid="empty">
          <td colspan={3}>No people</td>
        </DataTable.Empty>
      </DataTable.Body>
      {options.footer ? (
        <DataTable.Footer data-testid="footer">
          <DataTable.Row data-testid="footer-row">
            <DataTable.Cell data-testid="footer-cell">Total</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Footer>
      ) : null}
    </DataTable.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

const warnings = (spy: ReturnType<typeof vi.spyOn>, text: string): string[] =>
  spy.mock.calls
    .map((call: unknown[]) => String(call[0]))
    .filter((entry: string) => entry.includes(text))

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const nonButtonTrigger = (nativeButton: boolean) => (
  <DataTable.Root aria-label="People">
    <DataTable.Header>
      <DataTable.Row>
        <DataTable.ColumnHeader column="name">
          <DataTable.SortTrigger
            nativeButton={nativeButton}
            render={(props: any) => <div {...props} />}
          >
            Name
          </DataTable.SortTrigger>
        </DataTable.ColumnHeader>
      </DataTable.Row>
    </DataTable.Header>
  </DataTable.Root>
)

describe('DataTable idioms', () => {
  beforeEach(() => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
    reset()
  })

  it('renders a native table with its sections, rows and cells, named by aria-label', async () => {
    const { container } = render(() => table({}, { footer: true }))
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('TABLE')
    expect(root.getAttribute('role')).toBe('table')
    expect(root.getAttribute('aria-label')).toBe('People')
    expect(root.hasAttribute('data-grid')).toBe(false)
    expect(q(container, 'header').tagName).toBe('THEAD')
    expect(q(container, 'body').tagName).toBe('TBODY')
    expect(q(container, 'footer').tagName).toBe('TFOOT')
    for (const id of ['header', 'body', 'footer']) {
      expect(q(container, id).getAttribute('role')).toBe('rowgroup')
    }
    expect(q(container, 'row-ada').tagName).toBe('TR')
    expect(q(container, 'row-ada').getAttribute('role')).toBe('row')
    expect(q(container, 'head-name').tagName).toBe('TH')
    expect(q(container, 'head-name').getAttribute('role')).toBe('columnheader')
    expect(q(container, 'rowheader-ada').tagName).toBe('TH')
    expect(q(container, 'rowheader-ada').getAttribute('role')).toBe('rowheader')
    expect(q(container, 'cell-ada').tagName).toBe('TD')
    expect(q(container, 'cell-ada').getAttribute('role')).toBe('cell')
    expect(q(container, 'cell-ada').hasAttribute('tabindex')).toBe(false)
    expect(q(container, 'empty')).toBeNull()
  })

  it('labels the table by its Caption, and an aria-label wins over it', async () => {
    const captioned = render(() => table({ 'aria-label': undefined }, { caption: true }))
    await settle()
    const caption = q(captioned.container, 'caption')
    expect(caption.tagName).toBe('CAPTION')
    expect(caption.id).not.toBe('')
    expect(q(captioned.container, 'root').getAttribute('aria-labelledby')).toBe(caption.id)
    captioned.unmount()
    const labelled = render(() => table({}, { caption: true }))
    await settle()
    expect(q(labelled.container, 'root').hasAttribute('aria-labelledby')).toBe(false)
    expect(q(labelled.container, 'root').getAttribute('aria-label')).toBe('People')
  })

  it('renders the live status region after the table, empty', async () => {
    const { container } = render(() => table())
    await settle()
    const region = status(container)
    expect(q(container, 'root').nextElementSibling).toBe(region)
    expect(region.getAttribute('aria-live')).toBe('polite')
    expect(region.textContent).toBe('')
  })

  it('renders the Empty row while the body has no row, following the rows', async () => {
    const [ids, setIds] = createSignal<string[]>([])
    const { container } = render(() => table({}, { rows: ids }))
    await settle()
    expect(q(container, 'empty').tagName).toBe('TR')
    expect(q(container, 'empty').getAttribute('role')).toBe('row')
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    setIds(['ada'])
    await settle()
    expect(q(container, 'empty')).toBeNull()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(false)
    expect(q(container, 'row-ada')).not.toBeNull()
    setIds([])
    await settle()
    expect(q(container, 'empty')).not.toBeNull()
  })

  it('writes the Root state attributes', async () => {
    const { container } = render(() =>
      table({ grid: true, selectable: true, multiple: true, disabled: true }),
    )
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.hasAttribute('data-grid')).toBe(true)
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('data-sorted')).toBe(false)
  })

  it('makes a grid of cells with one tab stop that arrow keys move', async () => {
    const { container } = render(() => table({ grid: true }))
    await settle()
    expect(q(container, 'cell-ada').getAttribute('role')).toBe('gridcell')
    const stops = [...container.querySelectorAll<HTMLElement>('th, td')].filter(
      (cell) => cell.getAttribute('tabindex') === '0',
    )
    expect(stops).toHaveLength(1)
    expect(stops[0]).toBe(q(container, 'rowheader-ada'))
    expect(q(container, 'cell-ada').getAttribute('tabindex')).toBe('-1')
    q(container, 'rowheader-ada').focus()
    await key(q(container, 'rowheader-ada'), 'ArrowRight')
    expect(document.activeElement).toBe(q(container, 'cell-ada'))
    expect(q(container, 'cell-ada').getAttribute('tabindex')).toBe('0')
    expect(q(container, 'cell-ada').hasAttribute('data-highlighted')).toBe(true)
    await key(q(container, 'cell-ada'), 'ArrowDown')
    expect(document.activeElement).toBe(q(container, 'cell-bo'))
    await key(q(container, 'cell-bo'), 'ArrowLeft')
    expect(document.activeElement).toBe(q(container, 'rowheader-bo'))
    await key(q(container, 'rowheader-bo'), 'End')
    expect(document.activeElement).toBe(q(container, 'cell-bo'))
    await key(q(container, 'cell-bo'), 'Home')
    expect(document.activeElement).toBe(q(container, 'rowheader-bo'))
    await key(q(container, 'rowheader-bo'), 'ArrowUp')
    expect(document.activeElement).toBe(q(container, 'rowheader-ada'))
    expect(q(container, 'rowheader-ada').hasAttribute('data-highlighted')).toBe(true)
    expect(q(container, 'row-ada').hasAttribute('data-highlighted')).toBe(true)
  })

  it('selects a row on a press with selectOnPress and reports the pointer reason', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      table({ grid: true, selectable: true, selectOnPress: true, onValueChange }),
    )
    await settle()
    expect(q(container, 'row-ada').getAttribute('aria-selected')).toBe('false')
    await press(q(container, 'cell-bo'))
    expect(ariaSelected(container)).toEqual(['row-bo'])
    expect(dataSelected(container)).toEqual(['row-bo'])
    expect(q(container, 'cell-bo').hasAttribute('data-selected')).toBe(true)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('bo')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    await press(q(container, 'cell-cy'))
    expect(ariaSelected(container)).toEqual(['row-cy'])
  })

  it('does nothing on a row press without selectOnPress', async () => {
    const { container } = render(() => table({ grid: true, selectable: true }))
    await settle()
    await press(q(container, 'cell-bo'))
    expect(ariaSelected(container)).toEqual([])
  })

  it('selects several rows through the RowCheckbox and the SelectAllCheckbox', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      table(
        { selectable: true, multiple: true, onValueChange },
        { checkboxes: true, selectAll: true },
      ),
    )
    await settle()
    const first = q(container, 'checkbox-ada')
    expect(first.getAttribute('role')).toBe('checkbox')
    expect(first.getAttribute('aria-checked')).toBe('false')
    expect(first.getAttribute('aria-label')).toBe('Select')
    expect(first.hasAttribute('data-unchecked')).toBe(true)
    expect(q(container, 'indicator-ada')).toBeNull()
    await press(first)
    expect(first.getAttribute('aria-checked')).toBe('true')
    expect(first.hasAttribute('data-checked')).toBe(true)
    expect(q(container, 'indicator-ada').hasAttribute('data-checked')).toBe(true)
    expect(dataSelected(container)).toEqual(['row-ada'])
    expect(onValueChange.mock.calls[0][0]).toEqual(['ada'])
    const all = q(container, 'select-all')
    expect(all.getAttribute('aria-label')).toBe('Select all')
    expect(all.getAttribute('aria-checked')).toBe('mixed')
    expect(all.hasAttribute('data-indeterminate')).toBe(true)
    expect(q(container, 'select-all-indicator').hasAttribute('data-indeterminate')).toBe(true)
    await press(all)
    expect(dataSelected(container)).toEqual(['row-ada', 'row-bo', 'row-cy'])
    expect(all.getAttribute('aria-checked')).toBe('true')
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['ada', 'bo', 'cy'])
    await press(all)
    expect(dataSelected(container)).toEqual([])
    expect(all.getAttribute('aria-checked')).toBe('false')
    expect(q(container, 'indicator-ada')).toBeNull()
  })

  it('toggles a RowCheckbox with Space and names it by its row header', async () => {
    const { container } = render(() =>
      table({ selectable: true, multiple: true }, { checkboxes: true }),
    )
    await settle()
    const checkbox = q(container, 'checkbox-bo')
    expect(checkbox.getAttribute('aria-labelledby')).toBe(
      `${checkbox.id} ${q(container, 'rowheader-bo').id}`,
    )
    expect(checkbox.getAttribute('tabindex')).toBe('0')
    await key(checkbox, ' ')
    expect(dataSelected(container)).toEqual(['row-bo'])
  })

  it('keeps a controlled value until the app writes it, and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal<string[]>(['ada'])
    const onValueChange = vi.fn((next: string[], details: { cancel(): void }) => {
      if (next.includes('cy')) details.cancel()
      else setValue(next)
    })
    const { container } = render(() =>
      table(
        {
          selectable: true,
          multiple: true,
          get value() {
            return value()
          },
          onValueChange,
        },
        { checkboxes: true },
      ),
    )
    await settle()
    expect(dataSelected(container)).toEqual(['row-ada'])
    await press(q(container, 'checkbox-bo'))
    expect(dataSelected(container)).toEqual(['row-ada', 'row-bo'])
    await press(q(container, 'checkbox-cy'))
    expect(dataSelected(container)).toEqual(['row-ada', 'row-bo'])
    expect(onValueChange).toHaveBeenCalledTimes(2)
    setValue(['cy'])
    await settle()
    expect(dataSelected(container)).toEqual(['row-cy'])
  })

  it('starts at defaultValue and takes a custom isRowEqualToValue', async () => {
    const { container } = render(() =>
      table({
        selectable: true,
        defaultValue: 'BO',
        isRowEqualToValue: (row: string, value: string) =>
          row.toLowerCase() === value.toLowerCase(),
      }),
    )
    await settle()
    expect(dataSelected(container)).toEqual(['row-bo'])
  })

  it('leaves a disabled row out of selection and marks it', async () => {
    const { container } = render(() =>
      table(
        { grid: true, selectable: true, multiple: true },
        { checkboxes: true, selectAll: true, rowProps: (id) => ({ disabled: id === 'bo' }) },
      ),
    )
    await settle()
    expect(q(container, 'row-bo').getAttribute('aria-disabled')).toBe('true')
    expect(q(container, 'row-bo').hasAttribute('data-disabled')).toBe(true)
    expect(q(container, 'cell-bo').hasAttribute('data-disabled')).toBe(true)
    expect(q(container, 'checkbox-bo').getAttribute('aria-disabled')).toBe('true')
    await press(q(container, 'checkbox-bo'))
    expect(dataSelected(container)).toEqual([])
    await press(q(container, 'select-all'))
    expect(dataSelected(container)).toEqual(['row-ada', 'row-cy'])
  })

  it('cycles a SortTrigger through the directions and reports each change', async () => {
    const onSortChange = vi.fn()
    const { container } = render(() => table({ onSortChange }, { sortable: true }))
    await settle()
    const head = q(container, 'head-name')
    const trigger = q(container, 'sort-name')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(head.hasAttribute('data-sortable')).toBe(true)
    expect(q(container, 'head-age').hasAttribute('data-sortable')).toBe(false)
    expect(head.hasAttribute('aria-sort')).toBe(false)
    await press(trigger)
    expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'ascending' })
    expect(onSortChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(head.getAttribute('aria-sort')).toBe('ascending')
    expect(head.getAttribute('data-sort-direction')).toBe('ascending')
    expect(trigger.getAttribute('data-sort-direction')).toBe('ascending')
    expect(q(container, 'sort-indicator-name').getAttribute('data-sort-direction')).toBe(
      'ascending',
    )
    expect(q(container, 'sort-indicator-name').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'root').hasAttribute('data-sorted')).toBe(true)
    expect(status(container).textContent).toBe('Sorted by Name, ascending')
    await press(trigger)
    expect(head.getAttribute('aria-sort')).toBe('descending')
    expect(status(container).textContent).toBe('Sorted by Name, descending')
    await press(trigger)
    expect(onSortChange.mock.calls[2][0]).toBeNull()
    expect(head.hasAttribute('aria-sort')).toBe(false)
    expect(q(container, 'root').hasAttribute('data-sorted')).toBe(false)
  })

  it('alternates between the directions with allowUnsorted off and starts at firstDirection', async () => {
    const { container } = render(() => (
      <DataTable.Root aria-label="People" allowUnsorted={false} data-testid="root">
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader column="name" data-testid="head" label="Full name">
              <DataTable.SortTrigger firstDirection="descending" data-testid="trigger">
                Name
              </DataTable.SortTrigger>
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
      </DataTable.Root>
    ))
    await settle()
    await press(q(container, 'trigger'))
    expect(q(container, 'head').getAttribute('aria-sort')).toBe('descending')
    expect(status(container).textContent).toBe('Sorted by Full name, descending')
    await press(q(container, 'trigger'))
    expect(q(container, 'head').getAttribute('aria-sort')).toBe('ascending')
    await press(q(container, 'trigger'))
    expect(q(container, 'head').getAttribute('aria-sort')).toBe('descending')
  })

  it('follows a controlled sort and keeps it when the change is canceled', async () => {
    const [sort, setSort] = createSignal<{ column: string; direction: string } | null>(null)
    const onSortChange = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      table(
        {
          get sort() {
            return sort()
          },
          onSortChange,
        },
        { sortable: true },
      ),
    )
    await settle()
    await press(q(container, 'sort-name'))
    expect(onSortChange).toHaveBeenCalledTimes(1)
    expect(q(container, 'head-name').hasAttribute('aria-sort')).toBe(false)
    setSort({ column: 'age', direction: 'descending' })
    await settle()
    expect(q(container, 'head-age').getAttribute('aria-sort')).toBe('descending')
    expect(q(container, 'head-name').hasAttribute('aria-sort')).toBe(false)
    expect(status(container).textContent).toBe('Sorted by Age, descending')
  })

  it('disables a SortTrigger with the Root or its own disabled', async () => {
    const onSortChange = vi.fn()
    const own = render(() => (
      <DataTable.Root aria-label="People" onSortChange={onSortChange}>
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader column="name">
              <DataTable.SortTrigger disabled data-testid="trigger">
                Name
              </DataTable.SortTrigger>
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
      </DataTable.Root>
    ))
    await settle()
    expect(q(own.container, 'trigger').hasAttribute('data-disabled')).toBe(true)
    expect(q(own.container, 'trigger').hasAttribute('disabled')).toBe(true)
    await press(q(own.container, 'trigger'))
    own.unmount()
    const root = render(() => table({ disabled: true, onSortChange }, { sortable: true }))
    await settle()
    expect(q(root.container, 'sort-name').hasAttribute('data-disabled')).toBe(true)
    await press(q(root.container, 'sort-name'))
    expect(onSortChange).not.toHaveBeenCalled()
  })

  it('runs a row onAction on Enter in grid mode', async () => {
    const onAction = vi.fn()
    const { container } = render(() =>
      table({ grid: true }, { rowProps: (id) => (id === 'bo' ? { onAction } : {}) }),
    )
    await settle()
    const cell = q(container, 'cell-bo')
    cell.focus()
    await key(cell, 'Enter')
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('counts rows and columns for a virtualized table', async () => {
    const { container } = render(() =>
      table(
        { rows: IDS, virtualized: true, columnCount: 3, grid: true },
        {
          rowProps: (id) => ({ index: IDS.indexOf(id) }),
        },
      ),
    )
    await settle()
    expect(q(container, 'root').getAttribute('aria-rowcount')).toBe('4')
    expect(q(container, 'root').getAttribute('aria-colcount')).toBe('3')
    expect(q(container, 'row-bo').getAttribute('aria-rowindex')).toBe('3')
  })

  it('gives each cell its aria-colindex from columnIndex', async () => {
    const { container } = render(() => (
      <DataTable.Root aria-label="People" columnCount={2}>
        <DataTable.Body>
          <DataTable.Row>
            <DataTable.RowHeader data-testid="a" columnIndex={0}>
              a
            </DataTable.RowHeader>
            <DataTable.Cell data-testid="b" columnIndex={1}>
              b
            </DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    ))
    await settle()
    expect(q(container, 'a').getAttribute('aria-colindex')).toBe('1')
    expect(q(container, 'b').getAttribute('aria-colindex')).toBe('2')
  })

  it('gives the labels to the checkboxes and the status region', async () => {
    const { container } = render(() =>
      table(
        {
          selectable: true,
          multiple: true,
          labels: { selectAll: 'Pick everyone', selectRow: 'Pick' },
        },
        { checkboxes: true, selectAll: true },
      ),
    )
    await settle()
    expect(q(container, 'select-all').getAttribute('aria-label')).toBe('Pick everyone')
    expect(q(container, 'checkbox-ada').getAttribute('aria-label')).toBe('Pick')
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <DataTable.Root
        aria-label="People"
        selectable
        selectOnPress
        grid
        data-testid="root"
        className={(state: { selectable: boolean; sorted: boolean }) =>
          `root-${state.selectable}-${state.sorted}`
        }
        style={(state: { grid: boolean }) => ({ opacity: state.grid ? '0.5' : '1' })}
      >
        <DataTable.Body>
          <DataTable.Row
            value="ada"
            data-testid="row"
            className={(state: { selected: boolean }) => `row-${state.selected}`}
            style={(state: { selected: boolean }) => ({
              opacity: state.selected ? '0.75' : '1',
            })}
          >
            <DataTable.RowHeader data-testid="head">Ada</DataTable.RowHeader>
            <DataTable.Cell
              data-testid="cell"
              className={(state: { selected: boolean; disabled: boolean }) =>
                `cell-${state.selected}-${state.disabled}`
              }
              render={(props: any, state: { selected: boolean }) => (
                <td {...props} data-render={String(state.selected)} />
              )}
            >
              {(state: { selected: boolean }) => `cell:${state.selected}`}
            </DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-true-false')
    expect(q(container, 'root').style.opacity).toBe('0.5')
    expect(q(container, 'row').className).toBe('row-false')
    expect(q(container, 'cell').className).toBe('cell-false-false')
    expect(q(container, 'cell').textContent).toBe('cell:false')
    expect(q(container, 'cell').getAttribute('data-render')).toBe('false')
    await press(q(container, 'cell'))
    expect(q(container, 'row').className).toBe('row-true')
    expect(q(container, 'row').style.opacity).toBe('0.75')
    expect(q(container, 'cell').className).toBe('cell-true-false')
    expect(q(container, 'cell').textContent).toBe('cell:true')
    expect(q(container, 'cell').getAttribute('data-render')).toBe('true')
  })

  it('merges the author attributes and handlers and calls refs with the elements', async () => {
    const refs: Record<string, unknown> = {}
    const onClick = vi.fn()
    const { container } = render(() => (
      <DataTable.Root
        aria-label="People"
        id="mine"
        ref={(element: HTMLElement) => (refs.root = element)}
        data-testid="root"
        class="table"
      >
        <DataTable.Body ref={(element: HTMLElement) => (refs.body = element)} data-testid="body">
          <DataTable.Row
            data-testid="row"
            title="Ada"
            onClick={onClick}
            ref={(element: HTMLElement) => (refs.row = element)}
          >
            <DataTable.Cell
              data-testid="cell"
              headers="h"
              ref={(element: HTMLElement) => (refs.cell = element)}
            >
              a
            </DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    ))
    await settle()
    expect(refs.root).toBe(q(container, 'root'))
    expect(refs.body).toBe(q(container, 'body'))
    expect(refs.row).toBe(q(container, 'row'))
    expect(refs.cell).toBe(q(container, 'cell'))
    expect(q(container, 'root').id).toBe('mine')
    expect(q(container, 'root').className).toBe('table')
    expect(q(container, 'row').getAttribute('title')).toBe('Ada')
    expect(q(container, 'cell').getAttribute('headers')).toBe('h')
    await press(q(container, 'cell'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('moves a row element with its value when the rows reorder', async () => {
    const [ids, setIds] = createSignal(IDS)
    const { container } = render(() => table({ grid: true }, { rows: ids }))
    await settle()
    const bo = q(container, 'row-bo')
    setIds(['cy', 'bo', 'ada'])
    await settle()
    expect(q(container, 'row-bo')).toBe(bo)
    expect(
      [...container.querySelectorAll<HTMLElement>('tbody tr')].map((row) => row.dataset.testid),
    ).toEqual(['row-cy', 'row-bo', 'row-ada'])
  })

  it('warns once for a table with no name, and not for one with a Caption', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const named = render(() => table({ 'aria-label': undefined }, { caption: true }))
    await settle()
    await wait(30)
    const first = warnings(warnSpy, 'no accessible name')
    named.unmount()
    reset()
    render(() => table({ 'aria-label': undefined }))
    await settle()
    await wait(30)
    const second = warnings(warnSpy, 'no accessible name')
    warnSpy.mockRestore()
    expect(first).toHaveLength(0)
    expect(second).toHaveLength(1)
  })

  it('warns once for rows without a RowHeader or a RowCheckbox, a SortTrigger without a column, a SelectAllCheckbox without multiple, a cell without columnIndex and a virtualized table without rows', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <DataTable.Root aria-label="People" selectable virtualized columnCount={2}>
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader columnIndex={0}>
              <DataTable.SortTrigger>Name</DataTable.SortTrigger>
              <DataTable.SelectAllCheckbox />
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          <DataTable.Row value="ada">
            <DataTable.Cell>a</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    ))
    await settle()
    await wait(30)
    await settle()
    const texts = warnSpy.mock.calls.map((call: unknown[]) => String(call[0]))
    warnSpy.mockRestore()
    for (const fragment of [
      'has no <DataTable.RowHeader>',
      'has no <DataTable.RowCheckbox>',
      'has no `column`',
      'needs <DataTable.Root multiple>',
      'has no `columnIndex`',
      'needs `rows`',
      'has no `index`',
    ]) {
      expect(texts.filter((text) => text.includes(fragment))).toHaveLength(1)
    }
  })

  it('warns once for a row onAction outside grid mode and for rows with different cell counts in a grid', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <DataTable.Root aria-label="People">
        <DataTable.Body>
          <DataTable.Row onAction={() => {}}>
            <DataTable.Cell>a</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    ))
    await settle()
    await wait(30)
    const action = warnings(warnSpy, 'runs in grid mode only')
    warnSpy.mockRestore()
    expect(action).toHaveLength(1)
    const gridSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <DataTable.Root aria-label="People" grid>
        <DataTable.Body>
          <DataTable.Row>
            <DataTable.Cell>a</DataTable.Cell>
            <DataTable.Cell>b</DataTable.Cell>
          </DataTable.Row>
          <DataTable.Row>
            <DataTable.Cell>a</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    ))
    await settle()
    await wait(30)
    await settle()
    const rectangular = warnings(gridSpy, 'different numbers of cells')
    gridSpy.mockRestore()
    expect(rectangular).toHaveLength(1)
  })

  it('warns once when the value switches from uncontrolled to controlled', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const [value, setValue] = createSignal<string | undefined>(undefined)
    render(() =>
      table({
        selectable: true,
        get value() {
          return value()
        },
        onValueChange: () => {},
      }),
    )
    await settle()
    setValue('ada')
    await settle()
    await wait(20)
    const switched = warnings(errorSpy, 'controlled value state of')
    errorSpy.mockRestore()
    expect(switched).toHaveLength(1)
    expect(switched[0]).toContain('DataTable')
  })

  it('warns once when the sort switches from uncontrolled to controlled', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const [sort, setSort] = createSignal<{ column: string; direction: string } | undefined>(
      undefined,
    )
    render(() =>
      table({
        get sort() {
          return sort()
        },
        onSortChange: () => {},
      }),
    )
    await settle()
    setSort({ column: 'name', direction: 'ascending' })
    await settle()
    await wait(20)
    const switched = warnings(errorSpy, 'controlled sort state of')
    errorSpy.mockRestore()
    expect(switched).toHaveLength(1)
    expect(switched[0]).toContain('DataTable')
  })

  it('warns once when a SortTrigger renders a non-button with nativeButton on, and not with it off', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const on = render(() => nonButtonTrigger(true))
    await settle()
    const mismatched = warnings(errorSpy, 'expected a native <button>')
    on.unmount()
    const off = render(() => nonButtonTrigger(false))
    await settle()
    const matched = warnings(errorSpy, 'expected a')
    errorSpy.mockRestore()
    off.unmount()
    expect(mismatched).toHaveLength(1)
    expect(matched).toHaveLength(1)
  })

  it('throws outside a Root, a section, a Row, a ColumnHeader and a checkbox', () => {
    for (const part of [
      () => <DataTable.Body />,
      () => <DataTable.Caption />,
      () => <DataTable.Row />,
      () => <DataTable.Cell />,
      () => <DataTable.SelectAllCheckbox />,
      () => <DataTable.Empty />,
    ]) {
      expect(message(part)).toBe(
        'Base UI: DataTableRootContext is missing. DataTable parts must be placed within <DataTable.Root>.',
      )
    }
    expect(
      message(() => (
        <DataTable.Root aria-label="People">
          <DataTable.Row />
        </DataTable.Root>
      )),
    ).toBe(
      'Base UI: DataTableSectionContext is missing. <DataTable.Row> must be placed within <DataTable.Header>, <DataTable.Body> or <DataTable.Footer>.',
    )
    expect(
      message(() => (
        <DataTable.Root aria-label="People">
          <DataTable.Body>
            <DataTable.Cell />
          </DataTable.Body>
        </DataTable.Root>
      )),
    ).toBe(
      'Base UI: DataTableRowContext is missing. <DataTable.Cell> must be placed within <DataTable.Row>.',
    )
    expect(
      message(() => (
        <DataTable.Root aria-label="People">
          <DataTable.SortTrigger />
        </DataTable.Root>
      )),
    ).toBe(
      'Base UI: DataTableColumnHeaderContext is missing. <DataTable.SortTrigger> must be placed within <DataTable.ColumnHeader>.',
    )
    expect(
      message(() => (
        <DataTable.Root aria-label="People">
          <DataTable.CheckboxIndicator />
        </DataTable.Root>
      )),
    ).toBe(
      'Base UI: DataTableCheckboxContext is missing. <DataTable.CheckboxIndicator> must be placed within <DataTable.RowCheckbox> or <DataTable.SelectAllCheckbox>.',
    )
  })
})
