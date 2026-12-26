import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { DataTable } from '@base-ui/react/data-table'
import { Menu } from '@base-ui/react/menu'
import { ContextMenu } from '@base-ui/react/context-menu'
import { Pagination } from '@base-ui/react/pagination'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  MANY,
  MEMBERS,
  WINDOW,
  Members,
  Windowed,
  allCells,
  announced,
  button,
  cell,
  check,
  clearTextSelection,
  edit,
  emptyRow,
  focus,
  indicator,
  members,
  queryRow,
  remove,
  renderRows,
  row,
  rows,
  selectText,
  selected,
  settle,
  sortTrigger,
  sorted,
  status,
  tabStops,
  table,
  wait,
} from './fixtures'

/**
 * The behavior tests of Data Table. Upstream has no table, so this file is the spec
 * (`docs/design/log/data-table.md`: the 44 decisions, the API and the neutral suite plan, on top of
 * `data-table-research.md`): it is written once in the neutral form and runs on every adapter and
 * on the React mirror.
 *
 * Cells are found by `data-testid` (`cell-<row>-<column>`, the header row is `head` and the
 * footer row `foot`), so a broken accessible name fails its own test only. Grid mode is the Root's
 * `grid`; the default columns are Name (the RowHeader), Role and Email, so every cell of the
 * default grid is its own focus target and the tab stop starts on Ada Lovelace's name.
 */

const GRID = { grid: true }
const MULTIPLE = { selectable: true, multiple: true }

const ESCAPE_PREVENTED = (
  <button
    type="button"
    data-testid="guarded"
    onKeyDown={(event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
      }
    }}
  >
    Guarded
  </button>
)

const link = (onClick: (event: Event) => void) => (
  <a href="#grace" onClick={onClick}>
    Profile
  </a>
)

function actionsMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="menu-trigger">More</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="menu">
            <Menu.Item>Rename</Menu.Item>
            <Menu.Item>Remove</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** A table paginated five rows a page over `members(15)`, with a Next button after it. */
function Paged() {
  const [page, setPage] = React.useState(1)
  const all = members(15)
  return (
    <div>
      <button type="button">Before</button>
      <DataTable.Root aria-label="Members" data-testid="table" grid>
        <DataTable.Header>
          <DataTable.Row data-testid="row-head">
            <DataTable.ColumnHeader column="name" data-testid="cell-head-name">
              Name
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="role" data-testid="cell-head-role">
              Role
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          {all.slice((page - 1) * 5, page * 5).map((value) => (
            <DataTable.Row key={value} value={value} data-testid={`row-${value}`}>
              <DataTable.RowHeader data-testid={`cell-${value}-name`}>
                Member {value}
              </DataTable.RowHeader>
              <DataTable.Cell data-testid={`cell-${value}-role`}>Viewer</DataTable.Cell>
            </DataTable.Row>
          ))}
        </DataTable.Body>
      </DataTable.Root>
      <Pagination.Root totalPages={3} value={page} onValueChange={(next: number) => setPage(next)}>
        <Pagination.Next />
      </Pagination.Root>
    </div>
  )
}

describe('<DataTable />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA, table mode', () => {
    it('renders table, rowgroup, row, columnheader, rowheader and cell roles on the native elements', async () => {
      await render(<Members options={{ footer: true }} />)

      expect(table().tagName).toBe('TABLE')
      expect(table()).toHaveAttribute('role', 'table')
      expect(screen.getByTestId('caption').tagName).toBe('CAPTION')
      expect(screen.getByTestId('caption')).toHaveAttribute('role', 'caption')
      ;[
        { id: 'header', tag: 'THEAD' },
        { id: 'body', tag: 'TBODY' },
        { id: 'footer', tag: 'TFOOT' },
      ].forEach(({ id, tag }) => {
        expect(screen.getByTestId(id).tagName).toBe(tag)
        expect(screen.getByTestId(id)).toHaveAttribute('role', 'rowgroup')
      })
      expect(row('head').tagName).toBe('TR')
      expect(row('head')).toHaveAttribute('role', 'row')
      expect(row('ada')).toHaveAttribute('role', 'row')
      expect(row('foot')).toHaveAttribute('role', 'row')
      expect(cell('head', 'name').tagName).toBe('TH')
      expect(cell('head', 'name')).toHaveAttribute('role', 'columnheader')
      expect(cell('ada', 'name').tagName).toBe('TH')
      expect(cell('ada', 'name')).toHaveAttribute('role', 'rowheader')
      expect(cell('ada', 'role').tagName).toBe('TD')
      expect(cell('ada', 'role')).toHaveAttribute('role', 'cell')
      expect(cell('foot', 'role')).toHaveAttribute('role', 'cell')
      expect(cell('ada', 'name')).not.toHaveAttribute('scope')
    })

    it('keeps the roles when parts render divs', async () => {
      await render(
        <DataTable.Root aria-label="Members" data-testid="table" render={<div />}>
          <DataTable.Header data-testid="header" render={<div />}>
            <DataTable.Row data-testid="row-head" render={<div />}>
              <DataTable.ColumnHeader column="name" data-testid="cell-head-name" render={<div />}>
                Name
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="role" data-testid="cell-head-role" render={<div />}>
                Role
              </DataTable.ColumnHeader>
            </DataTable.Row>
          </DataTable.Header>
          <DataTable.Body data-testid="body" render={<div />}>
            <DataTable.Row value="ada" data-testid="row-ada" render={<div />}>
              <DataTable.RowHeader data-testid="cell-ada-name" render={<div />}>
                Ada Lovelace
              </DataTable.RowHeader>
              <DataTable.Cell data-testid="cell-ada-role" render={<div />}>
                Admin
              </DataTable.Cell>
            </DataTable.Row>
          </DataTable.Body>
        </DataTable.Root>,
      )

      expect(table().tagName).toBe('DIV')
      expect(screen.getByRole('table', { name: 'Members' })).toBe(table())
      expect(screen.getByTestId('header')).toHaveAttribute('role', 'rowgroup')
      expect(screen.getByTestId('body')).toHaveAttribute('role', 'rowgroup')
      expect(row('ada').tagName).toBe('DIV')
      expect(row('ada')).toHaveAttribute('role', 'row')
      expect(cell('head', 'name')).toHaveAttribute('role', 'columnheader')
      expect(cell('ada', 'name')).toHaveAttribute('role', 'rowheader')
      expect(cell('ada', 'role').tagName).toBe('DIV')
      expect(cell('ada', 'role')).toHaveAttribute('role', 'cell')
    })

    it('sets no tabindex on any cell', async () => {
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, defaultValue: ['grace'] }}
          options={{ checkbox: true, selectAll: true, sortable: true, footer: true }}
        />,
      )

      expect(allCells().length).toBeGreaterThan(0)
      allCells().forEach((element) => {
        expect(element).not.toHaveAttribute('tabindex')
      })
      expect(table()).not.toHaveAttribute('tabindex')
      await user.click(cell('alan', 'role'))
      expect(cell('alan', 'role')).not.toHaveFocus()
      allCells().forEach((element) => {
        expect(element).not.toHaveAttribute('tabindex')
      })
    })

    it('sets no aria-selected on rows when selectable', async () => {
      await render(
        <Members
          rootProps={{ ...MULTIPLE, defaultValue: ['grace'] }}
          options={{ checkbox: true }}
        />,
      )

      expect(row('grace')).toHaveAttribute('data-selected')
      screen.getAllByRole('row').forEach((element) => {
        expect(element).not.toHaveAttribute('aria-selected')
      })
    })

    it('sets no aria-disabled on a disabled row', async () => {
      await render(
        <Members
          rootProps={{ selectable: true }}
          options={{ checkbox: true, disabled: ['grace'] }}
        />,
      )

      expect(row('grace')).toHaveAttribute('data-disabled')
      expect(row('grace')).not.toHaveAttribute('aria-disabled')
      expect(table()).not.toHaveAttribute('aria-disabled')
    })

    it('sets no aria-labelledby on rows', async () => {
      await render(<Members />)

      expect(cell('ada', 'name').id).not.toBe('')
      MEMBERS.forEach((value) => {
        expect(row(value)).not.toHaveAttribute('aria-labelledby')
      })
    })

    it.each([
      { name: 'table mode', rootProps: { ...MULTIPLE } },
      { name: 'grid mode', rootProps: { ...MULTIPLE, grid: true } },
    ])(
      'never sets aria-readonly, aria-expanded, aria-level, aria-posinset or aria-setsize in $name',
      async ({ rootProps }) => {
        await render(
          <Members
            rootProps={{ ...rootProps, defaultValue: ['ada'] }}
            options={{ checkbox: true }}
          />,
        )

        expect(row('ada')).toHaveAttribute('data-selected')
        expect(table()).not.toHaveAttribute('aria-readonly')
        screen.getAllByRole('row').forEach((element) => {
          expect(element).not.toHaveAttribute('aria-expanded')
          expect(element).not.toHaveAttribute('aria-level')
          expect(element).not.toHaveAttribute('aria-posinset')
          expect(element).not.toHaveAttribute('aria-setsize')
        })
        allCells().forEach((element) => {
          expect(element).not.toHaveAttribute('aria-readonly')
        })
      },
    )

    it("renders the status region as the table's next sibling", async () => {
      await render(<Members />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(table().querySelector('[role="status"]')).toBe(null)
      expect(status().parentElement).toBe(screen.getByTestId('container'))
    })

    it('renders nothing but rows inside tbody', async () => {
      await render(<Members options={{ footer: true }} />)

      const children = Array.from(screen.getByTestId('body').children)
      expect(children).toHaveLength(MEMBERS.length)
      children.forEach((element) => {
        expect(element.tagName).toBe('TR')
        expect(element).toHaveAttribute('role', 'row')
      })
      expect(Array.from(table().children).map((element) => element.tagName)).toEqual([
        'CAPTION',
        'THEAD',
        'TBODY',
        'TFOOT',
      ])
    })
  })

  describe('roles and ARIA, grid mode', () => {
    it('renders role="grid" and gridcell', async () => {
      await render(<Members rootProps={GRID} options={{ footer: true }} />)

      expect(table()).toHaveAttribute('role', 'grid')
      expect(cell('ada', 'role')).toHaveAttribute('role', 'gridcell')
      expect(cell('foot', 'role')).toHaveAttribute('role', 'gridcell')
      expect(cell('ada', 'name')).toHaveAttribute('role', 'rowheader')
      expect(cell('head', 'role')).toHaveAttribute('role', 'columnheader')
    })

    it.each([
      { name: 'selectable and multiple', selectable: true, multiple: true, expected: 'true' },
      { name: 'multiple only', selectable: false, multiple: true, expected: null },
      { name: 'selectable only', selectable: true, multiple: false, expected: null },
    ])(
      'aria-multiselectable is $expected when $name',
      async ({ selectable, multiple, expected }) => {
        await render(<Members rootProps={{ grid: true, selectable, multiple }} />)

        expect(table().getAttribute('aria-multiselectable')).toBe(expected)
      },
    )

    it('sets no aria-multiselectable in table mode', async () => {
      await render(<Members rootProps={MULTIPLE} options={{ checkbox: true }} />)

      expect(table()).not.toHaveAttribute('aria-multiselectable')
    })

    it('sets aria-selected true or false on every selectable body row', async () => {
      await render(<Members rootProps={{ grid: true, selectable: true, defaultValue: 'grace' }} />)

      expect(row('grace')).toHaveAttribute('aria-selected', 'true')
      MEMBERS.filter((value) => value !== 'grace').forEach((value) => {
        expect(row(value)).toHaveAttribute('aria-selected', 'false')
      })
    })

    it('sets no aria-selected on header and footer rows, a row with selectable={false} or a disabled row', async () => {
      await render(
        <Members
          rootProps={{ grid: true, selectable: true }}
          options={{
            footer: true,
            disabled: ['grace'],
            rowProps: { alan: { selectable: false } },
          }}
        />,
      )

      expect(row('ada')).toHaveAttribute('aria-selected', 'false')
      expect(row('head')).not.toHaveAttribute('aria-selected')
      expect(row('foot')).not.toHaveAttribute('aria-selected')
      expect(row('alan')).not.toHaveAttribute('aria-selected')
      expect(row('grace')).not.toHaveAttribute('aria-selected')
    })

    it('sets no aria-selected when the table is not selectable', async () => {
      await render(<Members rootProps={GRID} />)

      screen.getAllByRole('row').forEach((element) => {
        expect(element).not.toHaveAttribute('aria-selected')
      })
    })

    it('sets aria-disabled on a disabled row and on a disabled root', async () => {
      const { setProps } = await render(
        <Members rootProps={GRID} options={{ disabled: ['grace'] }} />,
      )

      expect(row('grace')).toHaveAttribute('aria-disabled', 'true')
      expect(row('ada')).not.toHaveAttribute('aria-disabled')
      expect(table()).not.toHaveAttribute('aria-disabled')

      await setProps({ rootProps: { grid: true, disabled: true } })
      expect(table()).toHaveAttribute('aria-disabled', 'true')
    })

    it('labels a row by its RowHeader', async () => {
      await render(<Members rootProps={GRID} />)

      expect(cell('ada', 'name').id).not.toBe('')
      expect(row('ada').getAttribute('aria-labelledby')).toBe(cell('ada', 'name').id)
      expect(screen.getByRole('row', { name: 'Ada Lovelace' })).toBe(row('ada'))
    })
  })

  describe('data attributes', () => {
    it('sets data-grid, data-selectable, data-multiple and data-disabled on the root', async () => {
      const { setProps } = await render(<Members />)

      expect(table()).not.toHaveAttribute('data-grid')
      expect(table()).not.toHaveAttribute('data-selectable')
      expect(table()).not.toHaveAttribute('data-multiple')
      expect(table()).not.toHaveAttribute('data-disabled')
      await setProps({ rootProps: { grid: true, ...MULTIPLE, disabled: true } })
      expect(table()).toHaveAttribute('data-grid')
      expect(table()).toHaveAttribute('data-selectable')
      expect(table()).toHaveAttribute('data-multiple')
      expect(table()).toHaveAttribute('data-disabled')
    })

    it('sets data-selected and data-disabled on the row and its cells', async () => {
      await render(
        <Members
          rootProps={{ ...MULTIPLE, defaultValue: ['alan'] }}
          options={{ checkbox: true, disabled: ['grace'] }}
        />,
      )

      expect(row('alan')).toHaveAttribute('data-selected')
      expect(cell('alan', 'name')).toHaveAttribute('data-selected')
      expect(cell('alan', 'role')).toHaveAttribute('data-selected')
      expect(row('ada')).not.toHaveAttribute('data-selected')
      expect(cell('ada', 'role')).not.toHaveAttribute('data-selected')
      expect(row('grace')).toHaveAttribute('data-disabled')
      expect(cell('grace', 'role')).toHaveAttribute('data-disabled')
      expect(row('ada')).not.toHaveAttribute('data-disabled')
    })

    it('sets data-highlighted on the focused cell and its row in grid mode', async () => {
      const { user } = await render(<Members rootProps={GRID} />)

      expect(row('ada')).not.toHaveAttribute('data-highlighted')
      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      expect(row('ada')).toHaveAttribute('data-highlighted')
      expect(cell('ada', 'name')).toHaveAttribute('data-highlighted')
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'name')).not.toHaveAttribute('data-highlighted')
      expect(cell('ada', 'role')).toHaveAttribute('data-highlighted')
      await user.keyboard('{ArrowUp}')
      expect(row('ada')).not.toHaveAttribute('data-highlighted')
      expect(cell('head', 'role')).toHaveAttribute('data-highlighted')
    })

    it('sets data-highlighted on a cell while a control inside it has focus', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      expect(cell('grace', 'actions')).not.toHaveAttribute('data-highlighted')
      await user.click(edit('grace'))
      expect(edit('grace')).toHaveFocus()
      expect(cell('grace', 'actions')).toHaveAttribute('data-highlighted')
      expect(row('grace')).toHaveAttribute('data-highlighted')
    })

    it('sets data-sorted on the root while a sort is set', async () => {
      const { user } = await render(<Members options={{ sortable: true }} />)

      expect(table()).not.toHaveAttribute('data-sorted')
      await user.click(sortTrigger('name'))
      expect(table()).toHaveAttribute('data-sorted')
    })

    it('sets checkbox data attributes on RowCheckbox and its indicator', async () => {
      const { user } = await render(
        <Members rootProps={MULTIPLE} options={{ checkbox: true, disabled: ['grace'] }} />,
      )

      expect(check('ada')).toHaveAttribute('data-unchecked')
      expect(check('ada')).not.toHaveAttribute('data-checked')
      await user.click(check('ada'))
      expect(check('ada')).toHaveAttribute('data-checked')
      expect(indicator('ada')).toHaveAttribute('data-checked')
      expect(check('grace')).toHaveAttribute('data-disabled')
    })
  })

  describe('naming and caption', () => {
    it('labels the table by its Caption', async () => {
      await render(<Members />)

      const caption = screen.getByTestId('caption')
      expect(caption.id).not.toBe('')
      expect(table().getAttribute('aria-labelledby')).toBe(caption.id)
      expect(screen.getByRole('table', { name: 'Members' })).toBe(table())
      expect(table().firstElementChild).toBe(caption)
    })

    it('keeps a passed aria-label over the Caption', async () => {
      await render(<Members rootProps={{ 'aria-label': 'Team' }} />)

      expect(screen.getByRole('table', { name: 'Team' })).toBe(table())
      expect(table()).not.toHaveAttribute('aria-labelledby')
    })

    it('names a RowCheckbox "Select" plus its row header', async () => {
      await render(<Members rootProps={MULTIPLE} options={{ checkbox: true }} />)

      expect(check('ada')).toHaveAttribute('role', 'checkbox')
      expect(check('ada')).toHaveAttribute('aria-label', 'Select')
      expect(check('ada').getAttribute('aria-labelledby')).toBe(
        `${check('ada').id} ${cell('ada', 'name').id}`,
      )
      expect(screen.getByRole('checkbox', { name: 'Select Ada Lovelace' })).toBe(check('ada'))
    })

    it('names the SelectAllCheckbox "Select all"', async () => {
      await render(<Members rootProps={MULTIPLE} options={{ checkbox: true, selectAll: true }} />)

      expect(screen.getByRole('checkbox', { name: 'Select all' })).toBe(
        screen.getByTestId('check-all'),
      )
    })
  })

  describe('sorting', () => {
    it('a SortTrigger press calls onSortChange with the column at firstDirection', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ onSortChange }} options={{ sortable: true }} />,
      )

      expect(sortTrigger('name').tagName).toBe('BUTTON')
      expect(sortTrigger('name')).toHaveAttribute('type', 'button')
      expect(cell('head', 'name')).not.toHaveAttribute('aria-sort')
      await user.click(sortTrigger('name'))
      expect(onSortChange).toHaveBeenCalledTimes(1)
      expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'ascending' })
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
    })

    it('a second press reverses it and a third clears it', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ onSortChange }} options={{ sortable: true }} />,
      )

      await user.click(sortTrigger('name'))
      await user.click(sortTrigger('name'))
      expect(onSortChange.mock.calls[1][0]).toEqual({ column: 'name', direction: 'descending' })
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'descending')
      await user.click(sortTrigger('name'))
      expect(onSortChange.mock.calls[2][0]).toBe(null)
      expect(cell('head', 'name')).not.toHaveAttribute('aria-sort')
    })

    it('alternates between the two directions without allowUnsorted', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ onSortChange, allowUnsorted: false }} options={{ sortable: true }} />,
      )

      await user.click(sortTrigger('role'))
      await user.click(sortTrigger('role'))
      await user.click(sortTrigger('role'))
      expect(onSortChange.mock.calls.map((call) => call[0])).toEqual([
        { column: 'role', direction: 'ascending' },
        { column: 'role', direction: 'descending' },
        { column: 'role', direction: 'ascending' },
      ])
      expect(cell('head', 'role')).toHaveAttribute('aria-sort', 'ascending')
    })

    it('starts descending with firstDirection="descending"', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ onSortChange }}
          options={{ sortable: true, triggerProps: { name: { firstDirection: 'descending' } } }}
        />,
      )

      await user.click(sortTrigger('name'))
      await user.click(sortTrigger('name'))
      await user.click(sortTrigger('name'))
      expect(onSortChange.mock.calls.map((call) => call[0])).toEqual([
        { column: 'name', direction: 'descending' },
        { column: 'name', direction: 'ascending' },
        null,
      ])
    })

    it('starts another column at its first direction', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ onSortChange, defaultSort: { column: 'name', direction: 'descending' } }}
          options={{ sortable: true }}
        />,
      )

      await user.click(sortTrigger('role'))
      expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'role', direction: 'ascending' })
    })

    it('reports the trigger-press reason', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ onSortChange }} options={{ sortable: true }} />,
      )

      await user.click(sortTrigger('email'))
      expect(onSortChange.mock.calls[0][1].reason).toBe('trigger-press')
    })

    it('keeps the sort when onSortChange cancels it', async () => {
      const onSortChange = vi.fn((_sort: unknown, details: { cancel: () => void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Members rootProps={{ onSortChange }} options={{ sortable: true }} />,
      )

      await user.click(sortTrigger('name'))
      expect(onSortChange).toHaveBeenCalledTimes(1)
      expect(cell('head', 'name')).not.toHaveAttribute('aria-sort')
      expect(table()).not.toHaveAttribute('data-sorted')
    })

    it('keeps a controlled sort until the prop changes', async () => {
      const onSortChange = vi.fn()
      const sort = { column: 'name', direction: 'ascending' }
      const { user, setProps } = await render(
        <Members rootProps={{ sort, onSortChange }} options={{ sortable: true }} />,
      )

      await user.click(sortTrigger('name'))
      expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'descending' })
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
      await setProps({
        rootProps: { sort: { column: 'name', direction: 'descending' }, onSortChange },
      })
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'descending')
    })

    it('sets aria-sort only on the sorted header, never "none"', async () => {
      await render(
        <Members
          rootProps={{ defaultSort: { column: 'role', direction: 'descending' } }}
          options={{ sortable: true }}
        />,
      )

      expect(cell('head', 'role')).toHaveAttribute('aria-sort', 'descending')
      expect(cell('head', 'name')).not.toHaveAttribute('aria-sort')
      expect(cell('head', 'email')).not.toHaveAttribute('aria-sort')
      expect(table().querySelectorAll('[aria-sort]')).toHaveLength(1)
    })

    it('removes aria-sort from the previous header', async () => {
      const { user } = await render(
        <Members
          rootProps={{ defaultSort: { column: 'name', direction: 'ascending' } }}
          options={{ sortable: true }}
        />,
      )

      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
      await user.click(sortTrigger('role'))
      expect(cell('head', 'name')).not.toHaveAttribute('aria-sort')
      expect(cell('head', 'role')).toHaveAttribute('aria-sort', 'ascending')
    })

    it('sets aria-sort from a controlled sort without a SortTrigger', async () => {
      const { setProps } = await render(
        <Members rootProps={{ sort: { column: 'email', direction: 'ascending' } }} />,
      )

      expect(cell('head', 'email')).toHaveAttribute('aria-sort', 'ascending')
      await setProps({ rootProps: { sort: { column: 'name', direction: 'descending' } } })
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'descending')
      expect(cell('head', 'email')).not.toHaveAttribute('aria-sort')
    })

    it('sets data-sort-direction on the header, the trigger and the indicator', async () => {
      const { user } = await render(<Members options={{ sortable: true }} />)

      expect(cell('head', 'name')).not.toHaveAttribute('data-sort-direction')
      expect(sortTrigger('name')).not.toHaveAttribute('data-sort-direction')
      expect(indicator('name')).not.toHaveAttribute('data-sort-direction')
      await user.click(sortTrigger('name'))
      expect(cell('head', 'name')).toHaveAttribute('data-sort-direction', 'ascending')
      expect(sortTrigger('name')).toHaveAttribute('data-sort-direction', 'ascending')
      expect(indicator('name')).toHaveAttribute('data-sort-direction', 'ascending')
      expect(indicator('name')).toHaveAttribute('aria-hidden', 'true')
      expect(indicator('role')).not.toHaveAttribute('data-sort-direction')
    })

    it('sets data-sortable only on headers with a trigger', async () => {
      await render(<Members options={{ sortable: ['name'] }} />)

      expect(cell('head', 'name')).toHaveAttribute('data-sortable')
      expect(cell('head', 'role')).not.toHaveAttribute('data-sortable')
      expect(cell('head', 'email')).not.toHaveAttribute('data-sortable')
    })

    it('does not sort from a disabled trigger', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ onSortChange }}
          options={{ sortable: true, triggerProps: { name: { disabled: true } } }}
        />,
      )

      expect(sortTrigger('name')).toHaveAttribute('data-disabled')
      await user.click(sortTrigger('name'))
      expect(onSortChange).not.toHaveBeenCalled()
      expect(cell('head', 'name')).not.toHaveAttribute('aria-sort')
      await user.click(sortTrigger('role'))
      expect(onSortChange).toHaveBeenCalledTimes(1)
    })

    it.each([{ key: '{Enter}' }, { key: ' ' }])(
      'sorts with $key on a SortTrigger in table mode',
      async ({ key }) => {
        const onSortChange = vi.fn()
        const { user } = await render(
          <Members rootProps={{ onSortChange }} options={{ sortable: true }} />,
        )

        await user.tab()
        expect(sortTrigger('name')).toHaveFocus()
        await user.keyboard(key)
        expect(onSortChange).toHaveBeenCalledTimes(1)
        expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
      },
    )
  })

  describe('announcements', () => {
    it('announces the sort with the column label', async () => {
      const { user } = await render(<Members options={{ sortable: true }} />)

      await settle()
      expect(announced()).toBe('')
      await user.click(sortTrigger('name'))
      await waitFor(() => {
        expect(announced()).toBe('Sorted by Name, ascending')
      })
      await user.click(sortTrigger('name'))
      await waitFor(() => {
        expect(announced()).toBe('Sorted by Name, descending')
      })
    })

    it('uses the ColumnHeader label over the trigger text', async () => {
      const { user } = await render(
        <Members options={{ sortable: true, headerProps: { name: { label: 'Full name' } } }} />,
      )

      await user.click(sortTrigger('name'))
      await waitFor(() => {
        expect(announced()).toBe('Sorted by Full name, ascending')
      })
    })

    it('announces a controlled sort change', async () => {
      const { setProps } = await render(<Members rootProps={{ sort: null }} />)

      await settle()
      expect(announced()).toBe('')
      await setProps({ rootProps: { sort: { column: 'role', direction: 'descending' } } })
      await waitFor(() => {
        expect(announced()).toBe('Sorted by Role, descending')
      })
    })

    it('is silent on the first render', async () => {
      await render(
        <Members
          rootProps={{ defaultSort: { column: 'name', direction: 'ascending' } }}
          options={{ sortable: true }}
        />,
      )

      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
      await settle()
      expect(announced()).toBe('')
    })

    it('announces unsorted', async () => {
      const { user } = await render(
        <Members
          rootProps={{ defaultSort: { column: 'name', direction: 'descending' } }}
          options={{ sortable: true }}
        />,
      )

      await user.click(sortTrigger('name'))
      await waitFor(() => {
        expect(announced()).toBe('Not sorted')
      })
    })

    it('announces a row selected and not selected in grid mode', async () => {
      const { user } = await render(<Members rootProps={{ grid: true, ...MULTIPLE }} />)

      await settle()
      expect(announced()).toBe('')
      await user.tab()
      await user.keyboard(' ')
      await waitFor(() => {
        expect(announced()).toBe('Ada Lovelace selected')
      })
      await user.keyboard(' ')
      await waitFor(() => {
        expect(announced()).toBe('Ada Lovelace not selected')
      })
    })

    it.each([
      { name: 'table mode', grid: false },
      { name: 'grid mode', grid: true },
    ])('does not announce a RowCheckbox toggle in $name', async ({ grid }) => {
      const { user } = await render(
        <Members rootProps={{ grid, ...MULTIPLE }} options={{ checkbox: true }} />,
      )

      await user.click(check('grace'))
      expect(check('grace')).toHaveAttribute('aria-checked', 'true')
      await settle()
      expect(announced()).toBe('')
    })

    it('announces the count after a range', async () => {
      const { user } = await render(<Members rootProps={MULTIPLE} options={{ checkbox: true }} />)

      await user.click(check('ada'))
      await user.keyboard('{Shift>}')
      await user.click(check('alan'))
      await user.keyboard('{/Shift}')
      expect(selected()).toEqual(['ada', 'grace', 'alan'])
      await waitFor(() => {
        expect(announced()).toBe('3 rows selected')
      })
    })

    it('announces select-all and clear in table mode', async () => {
      const { user } = await render(
        <Members
          rootProps={MULTIPLE}
          options={{ checkbox: true, selectAll: true, disabled: ['linus'] }}
        />,
      )

      await user.click(screen.getByTestId('check-all'))
      await waitFor(() => {
        expect(announced()).toBe('4 rows selected')
      })
      await user.click(screen.getByTestId('check-all'))
      await waitFor(() => {
        expect(announced()).toBe('Selection cleared')
      })
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await render(
        <Members
          rootProps={{ labels: { sortedAscending: 'Busy', sortedDescending: 'Busy' } }}
          options={{ sortable: true }}
        />,
      )

      await user.click(sortTrigger('name'))
      await waitFor(() => {
        expect(announced()).toBe('Busy')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((list) => records.push(...list))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.click(sortTrigger('name'))
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'descending')
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Busy')
    })

    it('is silent for a controlled value change', async () => {
      const { user, setProps } = await render(
        <Members rootProps={{ grid: true, selectable: true, value: 'ada' }} />,
      )

      await user.tab()
      await setProps({ rootProps: { grid: true, selectable: true, value: 'grace' } })
      expect(selected()).toEqual(['grace'])
      await settle()
      expect(announced()).toBe('')
    })
  })

  describe('table-mode selection', () => {
    it('a RowCheckbox toggles its row in multiple mode', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ ...MULTIPLE, onValueChange }} options={{ checkbox: true }} />,
      )

      expect(check('grace')).toHaveAttribute('aria-checked', 'false')
      await user.click(check('grace'))
      await user.click(check('alan'))
      expect(selected()).toEqual(['grace', 'alan'])
      expect(check('grace')).toHaveAttribute('aria-checked', 'true')
      expect(sorted(onValueChange.mock.calls[1][0])).toEqual(['alan', 'grace'])
      await user.click(check('grace'))
      expect(selected()).toEqual(['alan'])
      expect(check('grace')).toHaveAttribute('aria-checked', 'false')
    })

    it('a RowCheckbox selects its row in single mode and clears it on a second press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ selectable: true, onValueChange }} options={{ checkbox: true }} />,
      )

      await user.click(check('grace'))
      expect(onValueChange.mock.calls[0][0]).toBe('grace')
      await user.click(check('alan'))
      expect(selected()).toEqual(['alan'])
      expect(check('grace')).toHaveAttribute('aria-checked', 'false')
      await user.click(check('alan'))
      expect(onValueChange.mock.calls[2][0]).toBe(null)
      expect(selected()).toEqual([])
    })

    it.each([
      { name: 'single', rootProps: { selectable: true, defaultValue: 'grace' } },
      { name: 'multiple', rootProps: { ...MULTIPLE, defaultValue: ['grace'] } },
    ])('keeps the last row with disallowEmptySelection in $name mode', async ({ rootProps }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ ...rootProps, disallowEmptySelection: true, onValueChange }}
          options={{ checkbox: true }}
        />,
      )

      expect(selected()).toEqual(['grace'])
      await user.click(check('grace'))
      expect(selected()).toEqual(['grace'])
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(check('alan'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('Space toggles a focused RowCheckbox', async () => {
      const { user } = await render(<Members rootProps={MULTIPLE} options={{ checkbox: true }} />)

      await focus(check('grace'))
      expect(selected()).toEqual([])
      await user.keyboard(' ')
      expect(selected()).toEqual(['grace'])
      await user.keyboard(' ')
      expect(selected()).toEqual([])
    })

    it('Shift+press on a RowCheckbox selects the range from the anchor', async () => {
      const { user } = await render(<Members rootProps={MULTIPLE} options={{ checkbox: true }} />)

      await user.click(check('grace'))
      await user.keyboard('{Shift>}')
      await user.click(check('linus'))
      await user.keyboard('{/Shift}')
      expect(selected()).toEqual(['grace', 'alan', 'linus'])
    })

    it('Shift+Space on a RowCheckbox selects the range from the anchor', async () => {
      const { user } = await render(<Members rootProps={MULTIPLE} options={{ checkbox: true }} />)

      await user.click(check('ada'))
      await focus(check('alan'))
      await user.keyboard('{Shift>} {/Shift}')
      expect(selected()).toEqual(['ada', 'grace', 'alan'])
    })

    it('the SelectAllCheckbox is unchecked, mixed or checked with the selection', async () => {
      const value: string[] = []
      const { setProps } = await render(
        <Members
          rootProps={{ ...MULTIPLE, value }}
          options={{ checkbox: true, selectAll: true }}
        />,
      )

      const all = screen.getByTestId('check-all')
      expect(all).toHaveAttribute('aria-checked', 'false')
      await setProps({ rootProps: { ...MULTIPLE, value: ['grace'] } })
      expect(all).toHaveAttribute('aria-checked', 'mixed')
      expect(all).toHaveAttribute('data-indeterminate')
      await setProps({ rootProps: { ...MULTIPLE, value: [...MEMBERS] } })
      expect(all).toHaveAttribute('aria-checked', 'true')
      expect(all).toHaveAttribute('data-checked')
    })

    it('the SelectAllCheckbox selects every enabled row with one change', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, onValueChange }}
          options={{ checkbox: true, selectAll: true }}
        />,
      )

      await user.click(screen.getByTestId('check-all'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual(sorted(MEMBERS))
      expect(selected()).toEqual([...MEMBERS])
    })

    it('the SelectAllCheckbox clears the rows when all are selected', async () => {
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, defaultValue: [...MEMBERS] }}
          options={{ checkbox: true, selectAll: true }}
        />,
      )

      expect(selected()).toEqual([...MEMBERS])
      await user.click(screen.getByTestId('check-all'))
      expect(selected()).toEqual([])
    })

    it("the SelectAllCheckbox leaves disabled rows' state alone", async () => {
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, defaultValue: ['alan'] }}
          options={{ checkbox: true, selectAll: true, disabled: ['alan', 'linus'] }}
        />,
      )

      await user.click(screen.getByTestId('check-all'))
      expect(selected()).toEqual(['ada', 'grace', 'alan', 'margaret'])
      await user.click(screen.getByTestId('check-all'))
      expect(selected()).toEqual(['alan'])
    })

    it('the SelectAllCheckbox selects over rows when given', async () => {
      const onValueChange = vi.fn()
      const all = [...MEMBERS, 'barbara', 'dennis']
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, rows: all, onValueChange }}
          options={{ checkbox: true, selectAll: true }}
        />,
      )

      expect(queryRow('barbara')).toBe(null)
      await user.click(screen.getByTestId('check-all'))
      expect(sorted(onValueChange.mock.calls[0][0])).toEqual(sorted(all))
    })

    it('reports the pointer and keyboard reasons', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ ...MULTIPLE, onValueChange }} options={{ checkbox: true }} />,
      )

      await user.click(check('ada'))
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      await focus(check('grace'))
      await user.keyboard(' ')
      expect(onValueChange.mock.calls[1][1].reason).toBe('keyboard')
    })

    it('keeps the value when onValueChange cancels the change', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel: () => void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Members rootProps={{ ...MULTIPLE, onValueChange }} options={{ checkbox: true }} />,
      )

      await user.click(check('grace'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual([])
      expect(check('grace')).toHaveAttribute('aria-checked', 'false')
    })

    it('a press on a row does nothing without selectOnPress', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ ...MULTIPLE, onValueChange }} options={{ checkbox: true }} />,
      )

      await user.click(cell('grace', 'role'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })

    it('a press on a row toggles it with selectOnPress', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, selectOnPress: true, onValueChange }}
          options={{ checkbox: true }}
        />,
      )

      await user.click(cell('grace', 'role'))
      expect(selected()).toEqual(['grace'])
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      await user.click(cell('grace', 'email'))
      expect(selected()).toEqual([])
    })

    it('does not select when the press ends with selected text', async () => {
      const onValueChange = vi.fn()
      await render(
        <Members
          rootProps={{ ...MULTIPLE, selectOnPress: true, onValueChange }}
          options={{ checkbox: true }}
        />,
      )
      onTestFinished(clearTextSelection)

      selectText(cell('grace', 'email'))
      await fireEvent.click(cell('grace', 'email'))
      expect(onValueChange).not.toHaveBeenCalled()
      clearTextSelection()
      await fireEvent.click(cell('grace', 'email'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a press on a button in a row does not select it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, selectOnPress: true, onValueChange }}
          options={{ checkbox: true, actions: true }}
        />,
      )

      await user.click(edit('grace'))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(cell('grace', 'role'))
      expect(selected()).toEqual(['grace'])
    })

    it('a disabled row is not selected by its RowCheckbox, which is aria-disabled', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ ...MULTIPLE, onValueChange }}
          options={{ checkbox: true, disabled: ['grace'] }}
        />,
      )

      expect(check('grace')).toHaveAttribute('aria-disabled', 'true')
      expect(check('ada')).not.toHaveAttribute('aria-disabled')
      await user.click(check('grace'))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(check('ada'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a RowCheckbox of a row with selectable={false} is aria-disabled', async () => {
      await render(
        <Members
          rootProps={MULTIPLE}
          options={{ checkbox: true, rowProps: { alan: { selectable: false } } }}
        />,
      )

      expect(check('alan')).toHaveAttribute('aria-disabled', 'true')
      expect(check('ada')).not.toHaveAttribute('aria-disabled')
    })
  })

  describe('grid-mode focus and the tab stop', () => {
    it('gives tabindex="0" to at most one cell', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ footer: true }} />)

      expect(tabStops()).toEqual(['cell-ada-name'])
      const others = allCells().filter((element) => element !== cell('ada', 'name'))
      others.forEach((element) => {
        expect(element).toHaveAttribute('tabindex', '-1')
      })
      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(tabStops()).toEqual(['cell-grace-role'])
    })

    it('makes the first cell of the first selected row the tab stop', async () => {
      const { user } = await render(
        <Members rootProps={{ grid: true, ...MULTIPLE, defaultValue: ['linus', 'grace'] }} />,
      )

      expect(tabStops()).toEqual(['cell-grace-name'])
      await user.tab()
      expect(cell('grace', 'name')).toHaveFocus()
    })

    it('makes the first body cell the tab stop when nothing is selected', async () => {
      const { user } = await render(<Members rootProps={{ grid: true, selectable: true }} />)

      expect(tabStops()).toEqual(['cell-ada-name'])
      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
    })

    it('makes the first header cell the tab stop when the body is empty', async () => {
      const { user } = await render(<Members rootProps={GRID} rows={[]} />)

      expect(tabStops()).toEqual(['cell-head-name'])
      await user.tab()
      expect(cell('head', 'name')).toHaveFocus()
    })

    it('does not focus on mount', async () => {
      await render(<Members rootProps={{ grid: true, selectable: true, defaultValue: 'alan' }} />)

      expect(document.body).toHaveFocus()
    })

    it('remembers the last focused cell', async () => {
      const { user } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(tabStops()).toEqual(['cell-grace-role'])
      await user.tab({ shift: true })
      expect(cell('grace', 'role')).toHaveFocus()
    })

    it('makes a cell current when a control inside it is clicked', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      expect(cell('alan', 'actions')).toHaveAttribute('tabindex', '-1')
      await user.click(edit('alan'))
      expect(edit('alan')).toHaveFocus()
      expect(tabStops()).toEqual(['cell-alan-actions'])
      await user.click(button('After'))
      await user.tab({ shift: true })
      expect(cell('alan', 'actions')).toHaveFocus()
    })

    it('keeps focus on the control a dialog returns it to', async () => {
      await render(<Members rootProps={GRID} options={{ actions: true }} />)

      expect(document.body).toHaveFocus()
      await focus(remove('linus'))
      await settle()
      expect(remove('linus')).toHaveFocus()
      expect(tabStops()).toEqual(['cell-linus-actions'])
    })

    it('moves the tab stop to the same column of the next row when its row is removed', async () => {
      const { user, setProps } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
      await setProps({ rows: ['ada', 'alan', 'linus', 'margaret'] })
      expect(queryRow('grace')).toBe(null)
      await waitFor(() => {
        expect(cell('alan', 'role')).toHaveFocus()
      })
      expect(tabStops()).toEqual(['cell-alan-role'])
    })

    it('keeps focus in the same row when the active column disappears', async () => {
      const { setProps } = await render(<Members rootProps={GRID} options={{ actions: true }} />)
      await focus(cell('grace', 'actions'))
      expect(cell('grace', 'actions')).toHaveFocus()
      await setProps({ options: { actions: false } })
      await waitFor(() => expect(cell('grace', 'email')).toHaveFocus())
      expect(tabStops()).toEqual(['cell-grace-email'])
    })

    it('moves the tab stop to the previous row when the last row is removed', async () => {
      const { user, setProps } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('margaret', 'email')).toHaveFocus()
      await setProps({ rows: ['ada', 'grace', 'alan', 'linus'] })
      await waitFor(() => {
        expect(cell('linus', 'email')).toHaveFocus()
      })
      expect(tabStops()).toEqual(['cell-linus-email'])
    })

    it('keeps the tab stop on a row moved by a sort', async () => {
      const { user, setProps } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
      await setProps({ rows: ['margaret', 'linus', 'alan', 'grace', 'ada'] })
      expect(rows()).toEqual(['margaret', 'linus', 'alan', 'grace', 'ada'])
      expect(tabStops()).toEqual(['cell-grace-role'])
      await user.tab({ shift: true })
      expect(cell('grace', 'role')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('ada', 'role')).toHaveFocus()
    })

    it('leaves every cell out of the tab sequence when disabled', async () => {
      const { user } = await render(
        <Members before rootProps={{ grid: true, disabled: true }} options={{ actions: true }} />,
      )

      allCells().forEach((element) => {
        expect(element).not.toHaveAttribute('tabindex')
      })
      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('lets a cell of a disabled row be the tab stop', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ disabled: ['ada'] }} />)

      expect(tabStops()).toEqual(['cell-ada-name'])
      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
    })
  })

  describe('Tab', () => {
    it('Tab into the grid lands on the tab stop', async () => {
      const { user } = await render(
        <Members
          before
          rootProps={{ grid: true, selectable: true, defaultValue: 'alan' }}
          options={{ sortable: true, actions: true }}
        />,
      )

      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(cell('alan', 'name')).toHaveFocus()
    })

    it('Shift+Tab into the grid lands on the tab stop and not on the last control', async () => {
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true, defaultValue: 'alan' }}
          options={{ actions: true }}
        />,
      )

      await user.click(button('After'))
      await user.tab({ shift: true })
      expect(cell('alan', 'name')).toHaveFocus()
      expect(remove('margaret')).not.toHaveFocus()
    })

    it('Tab from a cell focuses its first control', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.tab()
      await user.keyboard('{End}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.tab()
      expect(edit('ada')).toHaveFocus()
    })

    it('Tab from the last control of a cell leaves the grid', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(remove('grace'))
      expect(remove('grace')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('Shift+Tab from the first control focuses the cell', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(edit('grace'))
      await user.tab({ shift: true })
      expect(cell('grace', 'actions')).toHaveFocus()
    })

    it('Shift+Tab from a control focuses the previous control', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(remove('grace'))
      await user.tab({ shift: true })
      expect(edit('grace')).toHaveFocus()
    })

    it('Tab and Shift+Tab from a single-control target leave the grid', async () => {
      const { user } = await render(
        <Members before rootProps={GRID} options={{ sortable: true }} />,
      )

      await user.tab()
      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(sortTrigger('name')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
      await focus(sortTrigger('role'))
      await user.tab({ shift: true })
      expect(button('Before')).toHaveFocus()
    })

    it('never reaches the controls of another cell', async () => {
      const { user } = await render(
        <Members rootProps={GRID} options={{ actions: true, sortable: true }} />,
      )

      await user.tab()
      await user.keyboard('{End}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.tab()
      expect(edit('ada')).toHaveFocus()
      await user.tab()
      expect(remove('ada')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it("Tab from a disabled row's cell or its control leaves the grid", async () => {
      const { user } = await render(
        <Members rootProps={GRID} options={{ actions: true, disabled: ['ada'] }} />,
      )

      await user.tab()
      await user.keyboard('{End}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()

      await focus(edit('ada'))
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('does not handle Tab in table mode', async () => {
      const { user } = await render(
        <Members before options={{ sortable: ['name', 'role'], actions: true }} />,
      )

      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(sortTrigger('name')).toHaveFocus()
      await user.tab()
      expect(sortTrigger('role')).toHaveFocus()
      await user.tab()
      expect(edit('ada')).toHaveFocus()
      await user.tab()
      expect(remove('ada')).toHaveFocus()
      await user.tab()
      expect(edit('grace')).toHaveFocus()
      await user.tab({ shift: true })
      expect(remove('ada')).toHaveFocus()
    })
  })

  describe('grid keyboard navigation', () => {
    it('Right and Left move between cells and stop at the edges', async () => {
      const { user } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(cell('ada', 'name')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'role')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'email')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'email')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(cell('ada', 'role')).toHaveFocus()
    })

    it('does not sort the same rows on each arrow', async () => {
      const { user } = await render(<Members rootProps={GRID} />)
      await user.tab()
      await user.keyboard('{ArrowDown}')
      const compare = vi.spyOn(row('grace'), 'compareDocumentPosition')
      try {
        await user.keyboard('{ArrowDown}')
        expect(cell('alan', 'name')).toHaveFocus()
        expect(compare).not.toHaveBeenCalled()
      } finally {
        compare.mockRestore()
      }
    })

    it('Down and Up move between rows in the same column and stop at the edges', async () => {
      const { user } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowDown}')
      expect(cell('grace', 'role')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('alan', 'role')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(cell('grace', 'role')).toHaveFocus()
      await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
      expect(cell('head', 'role')).toHaveFocus()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}')
      expect(cell('margaret', 'role')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('margaret', 'role')).toHaveFocus()
    })

    it('Up from the first body row reaches the header', async () => {
      const { user } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(cell('ada', 'email')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(cell('head', 'email')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('ada', 'email')).toHaveFocus()
    })

    it('Down from the last body row reaches the footer', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ footer: true }} />)

      await focus(cell('margaret', 'role'))
      await user.keyboard('{ArrowDown}')
      expect(cell('foot', 'role')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('foot', 'role')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(cell('margaret', 'role')).toHaveFocus()
    })

    it("Home and End go to the row's ends", async () => {
      const { user } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
      await user.keyboard('{End}')
      expect(cell('grace', 'email')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(cell('grace', 'name')).toHaveFocus()
    })

    it('Ctrl+Home and Ctrl+End go to the first and the last cell', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ footer: true }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('foot', 'email')).toHaveFocus()
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(cell('head', 'name')).toHaveFocus()
    })

    it('Page Down and Page Up move ten rows in the same column and clamp', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rows={members(25)} rootProps={{ grid: true, selectable: true, onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(cell('m0', 'role')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(cell('m10', 'role')).toHaveFocus()
      await user.keyboard('{PageDown}{PageDown}')
      expect(cell('m24', 'role')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(cell('m14', 'role')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(cell('m4', 'role')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('skips the Empty row', async () => {
      const { user } = await render(
        <Members rootProps={GRID} rows={[]} empty={emptyRow()} options={{ footer: true }} />,
      )

      await user.tab()
      expect(cell('head', 'name')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('foot', 'name')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(cell('head', 'name')).toHaveFocus()
    })

    it('lands on cells of disabled rows', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ disabled: ['grace'] }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(cell('grace', 'name')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
    })

    it.each([
      { name: 'ArrowRight', init: { key: 'ArrowRight' } },
      { name: 'ArrowLeft', init: { key: 'ArrowLeft' } },
      { name: 'ArrowDown', init: { key: 'ArrowDown' } },
      { name: 'ArrowUp', init: { key: 'ArrowUp' } },
      { name: 'Home', init: { key: 'Home' } },
      { name: 'End', init: { key: 'End' } },
      { name: 'Ctrl+Home', init: { key: 'Home', ctrlKey: true } },
      { name: 'Ctrl+End', init: { key: 'End', ctrlKey: true } },
      { name: 'PageDown', init: { key: 'PageDown' } },
      { name: 'PageUp', init: { key: 'PageUp' } },
    ])('prevents the default of $name, which it handles', async ({ init }) => {
      const { user } = await render(<Members rootProps={GRID} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
      expect(await fireEvent.keyDown(cell('grace', 'role'), init)).toBe(false)
      expect(cell('grace', 'role')).not.toHaveFocus()
    })

    it.each([
      { name: 'Shift+ArrowLeft', init: { key: 'ArrowLeft', shiftKey: true } },
      { name: 'Shift+ArrowRight', init: { key: 'ArrowRight', shiftKey: true } },
      { name: 'Alt+ArrowDown', init: { key: 'ArrowDown', altKey: true } },
      { name: 'Alt+ArrowUp', init: { key: 'ArrowUp', altKey: true } },
    ])('passes $name through', async ({ init }) => {
      const { user } = await render(<Members rootProps={{ grid: true, ...MULTIPLE }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      expect(cell('grace', 'role')).toHaveFocus()
      expect(await fireEvent.keyDown(cell('grace', 'role'), init)).toBe(true)
      expect(cell('grace', 'role')).toHaveFocus()
      expect(selected()).toEqual([])
    })

    it('does not prevent Escape on a cell, and changes nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ grid: true, ...MULTIPLE, defaultValue: ['ada'], onValueChange }} />,
      )

      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      expect(await fireEvent.keyDown(cell('ada', 'name'), { key: 'Escape' })).toBe(true)
      expect(cell('ada', 'name')).toHaveFocus()
      expect(selected()).toEqual(['ada'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does nothing in table mode', async () => {
      const { user } = await render(<Members options={{ actions: true }} />)

      await user.click(edit('grace'))
      expect(edit('grace')).toHaveFocus()
      expect(await fireEvent.keyDown(edit('grace'), { key: 'ArrowDown' })).toBe(true)
      expect(edit('grace')).toHaveFocus()
      expect(await fireEvent.keyDown(edit('grace'), { key: 'ArrowRight' })).toBe(true)
      expect(edit('grace')).toHaveFocus()
      expect(await fireEvent.keyDown(edit('grace'), { key: 'Escape' })).toBe(true)
      expect(edit('grace')).toHaveFocus()
    })
  })

  describe('cell targets', () => {
    it('focuses the only button of a cell instead of the cell', async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{
            extra: {
              'grace-email': (
                <button type="button" data-testid="copy">
                  Copy
                </button>
              ),
            },
          }}
        />,
      )

      expect(cell('grace', 'email')).not.toHaveAttribute('tabindex')
      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}{ArrowRight}')
      expect(screen.getByTestId('copy')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(cell('grace', 'role')).toHaveFocus()
    })

    it('focuses a SortTrigger when arrowing onto its header', async () => {
      const { user } = await render(
        <Members rootProps={GRID} options={{ sortable: ['name', 'role'] }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowUp}')
      expect(sortTrigger('name')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(sortTrigger('role')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('head', 'email')).toHaveFocus()
      expect(cell('head', 'name')).not.toHaveAttribute('tabindex')
    })

    it('focuses the cell when it holds two controls', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.tab()
      await user.keyboard('{End}')
      expect(cell('ada', 'actions')).toHaveFocus()
      expect(cell('ada', 'actions')).toHaveAttribute('tabindex', '0')
    })

    it('focuses the cell when its only control is a text field', async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ extra: { 'grace-email': <input aria-label="Note" /> } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{End}')
      expect(cell('grace', 'email')).toHaveFocus()
    })

    it("focuses a checkbox input that is its cell's only control", async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ extra: { 'grace-email': <input type="checkbox" aria-label="Star" /> } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{End}')
      expect(screen.getByRole('checkbox', { name: 'Star' })).toHaveFocus()
    })

    it('focuses a link in a cell', async () => {
      const { user } = await render(
        <Members rootProps={GRID} options={{ extra: { 'grace-email': link(() => {}) } }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{End}')
      expect(screen.getByRole('link', { name: 'Profile' })).toHaveFocus()
    })

    it("focuses a RowCheckbox that is its cell's only control", async () => {
      const { user } = await render(
        <Members rootProps={{ grid: true, ...MULTIPLE }} options={{ checkbox: true }} />,
      )

      await user.tab()
      expect(check('ada')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(check('grace')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('grace', 'name')).toHaveFocus()
    })
  })

  describe('controls inside cells', () => {
    it('Enter on a cell with controls focuses its first control', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.tab()
      await user.keyboard('{End}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(edit('ada')).toHaveFocus()
    })

    it('F2 moves from the cell to its first control and back', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.tab()
      await user.keyboard('{End}{F2}')
      expect(edit('ada')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(remove('ada')).toHaveFocus()
      await user.keyboard('{F2}')
      expect(cell('ada', 'actions')).toHaveFocus()
    })

    it('Escape from a control focuses its cell', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(remove('alan'))
      await user.keyboard('{Escape}')
      expect(cell('alan', 'actions')).toHaveFocus()
    })

    it('leaves Escape to the composing text field', async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ actions: true, extra: { 'alan-actions': <input aria-label="Note" /> } }}
        />,
      )
      const input = screen.getByRole('textbox', { name: 'Note' })
      await user.click(input)
      await fireEvent.keyDown(input, { key: 'Escape', isComposing: true })
      expect(input).toHaveFocus()
    })

    it('Escape from a text field focuses its cell', async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ actions: true, extra: { 'alan-actions': <input aria-label="Note" /> } }}
        />,
      )

      await user.click(screen.getByRole('textbox', { name: 'Note' }))
      await user.keyboard('{Escape}')
      expect(cell('alan', 'actions')).toHaveFocus()
    })

    it('ignores Escape a widget already prevented', async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ actions: true, extra: { 'ada-actions': ESCAPE_PREVENTED } }}
        />,
      )

      const guarded = screen.getByTestId('guarded')
      await user.click(guarded)
      await user.keyboard('{Escape}')
      expect(guarded).toHaveFocus()
      await user.keyboard('{F2}')
      expect(cell('ada', 'actions')).toHaveFocus()
    })

    it("Right and Left move between a cell's buttons", async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(edit('ada'))
      await user.keyboard('{ArrowRight}')
      expect(remove('ada')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(remove('ada')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(edit('ada')).toHaveFocus()
    })

    it('Left from the first control focuses the cell', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(edit('grace'))
      await user.keyboard('{ArrowLeft}')
      expect(cell('grace', 'actions')).toHaveFocus()
    })

    it('Down and Up from a button move to the cell below and above', async () => {
      const { user } = await render(<Members rootProps={GRID} options={{ actions: true }} />)

      await user.click(edit('grace'))
      await user.keyboard('{ArrowDown}')
      expect(cell('alan', 'actions')).toHaveFocus()
      await user.click(remove('grace'))
      await user.keyboard('{ArrowUp}')
      expect(cell('ada', 'actions')).toHaveFocus()
    })

    it('does not enter the controls of a disabled row', async () => {
      const { user } = await render(
        <Members rootProps={GRID} options={{ actions: true, disabled: ['ada'] }} />,
      )

      await user.tab()
      await user.keyboard('{End}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.keyboard('{F2}')
      expect(cell('ada', 'actions')).toHaveFocus()
      await user.keyboard('{ArrowDown}{F2}')
      expect(edit('grace')).toHaveFocus()
    })
  })

  describe('keys from inside cells', () => {
    it('types Space and letters into a text field', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, ...MULTIPLE, onValueChange }}
          options={{ extra: { 'grace-email': <input aria-label="Note" /> } }}
        />,
      )

      const input = screen.getByRole('textbox', { name: 'Note' }) as HTMLInputElement
      await user.click(input)
      await user.keyboard('n b')
      expect(input).toHaveFocus()
      expect(input.value).toBe('n b')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([{ key: 'ArrowLeft' }, { key: 'ArrowRight' }, { key: 'Home' }, { key: 'End' }])(
      'leaves $key to a text field',
      async ({ key }) => {
        const { user } = await render(
          <Members
            rootProps={GRID}
            options={{
              actions: true,
              extra: { 'grace-actions': <input aria-label="Note" defaultValue="abc" /> },
            }}
          />,
        )

        const input = screen.getByRole('textbox', { name: 'Note' })
        await user.click(input)
        expect(await fireEvent.keyDown(input, { key })).toBe(true)
        expect(input).toHaveFocus()
      },
    )

    it('leaves Up and Down to a select', async () => {
      const control = (
        <select aria-label="Kind" data-testid="control">
          <option>A</option>
          <option>B</option>
        </select>
      )
      await render(<Members rootProps={GRID} options={{ extra: { 'grace-email': control } }} />)

      const element = screen.getByTestId('control')
      await focus(element)
      expect(await fireEvent.keyDown(element, { key: 'ArrowDown' })).toBe(true)
      expect(element).toHaveFocus()
      expect(await fireEvent.keyDown(element, { key: 'ArrowUp' })).toBe(true)
      expect(element).toHaveFocus()
    })

    it('ignores keys a widget already prevented', async () => {
      const guarded = (
        <button
          type="button"
          data-testid="guarded"
          onKeyDown={(event: KeyboardEvent) => event.preventDefault()}
        >
          Guarded
        </button>
      )
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ actions: true, extra: { 'grace-actions': guarded } }}
        />,
      )

      await user.click(screen.getByTestId('guarded'))
      await user.keyboard('{ArrowDown}')
      expect(screen.getByTestId('guarded')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(screen.getByTestId('guarded')).toHaveFocus()
    })

    it('ignores keys from a popup opened from a cell', async () => {
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ actions: true, extra: { 'ada-actions': actionsMenu() } }}
        />,
      )

      await user.click(screen.getByTestId('menu-trigger'))
      const popup = await screen.findByTestId('menu')
      await waitFor(() => {
        expect(popup.contains(document.activeElement)).toBe(true)
      })
      await user.keyboard('{ArrowDown}')
      expect(popup.contains(document.activeElement)).toBe(true)
      expect(cell('grace', 'actions')).not.toHaveFocus()
      await user.keyboard('{End}')
      expect(popup.contains(document.activeElement)).toBe(true)
    })

    it('ignores keys from a nested grid', async () => {
      const nested = (
        <DataTable.Root aria-label="Versions" grid>
          <DataTable.Body>
            {['v1', 'v2'].map((value) => (
              <DataTable.Row key={value} value={value}>
                <DataTable.RowHeader data-testid={`nested-${value}`}>{value}</DataTable.RowHeader>
              </DataTable.Row>
            ))}
          </DataTable.Body>
        </DataTable.Root>
      )
      const { user } = await render(
        <Members rootProps={GRID} options={{ extra: { 'grace-email': nested } }} />,
      )

      await focus(screen.getByTestId('nested-v1'))
      await user.keyboard('{ArrowDown}')
      expect(screen.getByTestId('nested-v2')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(screen.getByTestId('nested-v2')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(screen.getByTestId('nested-v2')).toHaveFocus()
    })

    it("Enter on a SortTrigger sorts and does not run the row's action", async () => {
      const onSortChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, onSortChange }}
          options={{ sortable: true, rowProps: { head: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowUp}')
      expect(sortTrigger('name')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onSortChange).toHaveBeenCalledTimes(1)
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
      await user.keyboard(' ')
      expect(onSortChange).toHaveBeenCalledTimes(2)
      expect(onAction).not.toHaveBeenCalled()
    })

    it("does not run the row's action on Enter from a button inside a cell", async () => {
      const onAction = vi.fn()
      const onClick = vi.fn()
      const open = (
        <button type="button" onClick={onClick}>
          Open
        </button>
      )
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ extra: { 'grace-email': open }, rowProps: { grace: { onAction } } }}
        />,
      )

      await focus(button('Open'))
      await user.keyboard('{Enter}')
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('grid selection keys', () => {
    const rootProps = { grid: true, ...MULTIPLE }

    it('Space toggles the focused row', async () => {
      const { user } = await render(<Members rootProps={rootProps} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(row('ada')).toHaveAttribute('aria-selected', 'false')
      await user.keyboard(' ')
      expect(row('ada')).toHaveAttribute('aria-selected', 'true')
      expect(cell('ada', 'role')).toHaveFocus()
      await user.keyboard(' ')
      expect(row('ada')).toHaveAttribute('aria-selected', 'false')
    })

    it('Space on a header cell does nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Members rootProps={{ ...rootProps, onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowUp}')
      expect(cell('head', 'name')).toHaveFocus()
      await user.keyboard(' ')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown} ')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('Shift+Space selects the range from the anchor', async () => {
      const { user } = await render(<Members rootProps={rootProps} />)

      await user.tab()
      await user.keyboard(' {ArrowDown}{ArrowDown}')
      expect(selected()).toEqual(['ada'])
      await user.keyboard('{Shift>} {/Shift}')
      expect(selected()).toEqual(['ada', 'grace', 'alan'])
    })

    it('Shift+Down extends the range and Shift+Up shrinks it back', async () => {
      const { user } = await render(<Members rootProps={rootProps} />)

      await user.tab()
      await user.keyboard(' {Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['ada', 'grace', 'alan'])
      expect(cell('alan', 'name')).toHaveFocus()
      await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
      expect(selected()).toEqual(['ada', 'grace'])
      expect(cell('grace', 'name')).toHaveFocus()
    })

    it('Shift+Up stops at the first body row', async () => {
      const { user } = await render(<Members rootProps={rootProps} />)

      await user.tab()
      await user.keyboard(' {Shift>}{ArrowUp}{/Shift}')
      expect(cell('ada', 'name')).toHaveFocus()
      expect(selected()).toEqual(['ada'])
    })

    it('Shift+Page Down extends the range ten rows', async () => {
      const { user } = await render(<Members rows={members(25)} rootProps={rootProps} />)

      await user.tab()
      await user.keyboard(' {Shift>}{PageDown}{/Shift}')
      expect(selected()).toEqual(members(11))
      expect(cell('m10', 'name')).toHaveFocus()
    })

    it('Ctrl+Shift+End and Ctrl+Shift+Home select to the last and the first row', async () => {
      const { user } = await render(<Members rootProps={rootProps} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowRight} ')
      expect(selected()).toEqual(['alan'])
      await user.keyboard('{Control>}{Shift>}{End}{/Shift}{/Control}')
      expect(selected()).toEqual(['alan', 'linus', 'margaret'])
      expect(cell('margaret', 'role')).toHaveFocus()
      await user.keyboard('{Control>}{Shift>}{Home}{/Shift}{/Control}')
      expect(selected()).toEqual(['ada', 'grace', 'alan'])
      expect(cell('ada', 'role')).toHaveFocus()
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      '$modifier+A selects every enabled row and clears them when all are selected',
      async ({ modifier }) => {
        const { user } = await render(
          <Members rootProps={rootProps} options={{ disabled: ['linus'] }} />,
        )

        await user.tab()
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(selected()).toEqual(['ada', 'grace', 'alan', 'margaret'])
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(selected()).toEqual([])
      },
    )

    it('ranges skip disabled rows', async () => {
      const { user } = await render(
        <Members rootProps={rootProps} options={{ disabled: ['grace'] }} />,
      )

      await user.tab()
      await user.keyboard(' {Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(cell('alan', 'name')).toHaveFocus()
      expect(selected()).toEqual(['ada', 'alan'])
    })

    it('focus moves do not move the anchor', async () => {
      const { user } = await render(<Members rootProps={rootProps} />)

      await user.tab()
      await user.keyboard('{ArrowDown} ')
      expect(selected()).toEqual(['grace'])
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}')
      expect(cell('linus', 'role')).toHaveFocus()
      await user.keyboard('{Shift>} {/Shift}')
      expect(selected()).toEqual(['grace', 'alan', 'linus'])
    })

    it('calls onValueChange once per gesture', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Members rootProps={{ ...rootProps, onValueChange }} />)

      await user.tab()
      await user.keyboard(' ')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await user.keyboard('{Control>}{Shift>}{End}{/Shift}{/Control}')
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(sorted(onValueChange.mock.calls[1][0])).toEqual(sorted(MEMBERS))
      await user.keyboard('{Control>}a{/Control}')
      expect(onValueChange).toHaveBeenCalledTimes(3)
      expect(onValueChange.mock.calls[2][1].reason).toBe('keyboard')
    })

    it('the selection keys do nothing when not selectable', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ grid: true, multiple: true, onValueChange }} />,
      )

      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      await user.keyboard(' {Shift>} {/Shift}{Shift>}{ArrowDown}{/Shift}{Control>}a{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })

    it('a RowCheckbox toggles its row in grid mode', async () => {
      const { user } = await render(<Members rootProps={rootProps} options={{ checkbox: true }} />)

      await user.click(check('alan'))
      expect(row('alan')).toHaveAttribute('aria-selected', 'true')
      expect(check('alan')).toHaveFocus()
      await user.keyboard(' ')
      expect(row('alan')).toHaveAttribute('aria-selected', 'false')
    })
  })

  describe('prop: selectOnPress', () => {
    it('a press on a row selects it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true, selectOnPress: true, onValueChange }}
        />,
      )

      await user.click(cell('grace', 'role'))
      expect(selected()).toEqual(['grace'])
      expect(cell('grace', 'role')).toHaveFocus()
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    })

    it('discards the anchor of a refused controlled press', async () => {
      const onValueChange = vi.fn((_value, details) => {
        if (customElements.get('hamur-data-table')) details.cancel()
      })
      const rootProps = { grid: true, ...MULTIPLE, selectOnPress: true, value: [], onValueChange }
      const { user } = await render(<Members rootProps={rootProps} />)
      await user.click(cell('ada', 'role'))
      await user.keyboard('{Shift>}')
      await user.click(cell('alan', 'role'))
      await user.keyboard('{/Shift}')
      expect(onValueChange.mock.calls[1][0]).toEqual(['alan'])
    })

    it('Shift+press selects the range from the anchor', async () => {
      const { user } = await render(
        <Members rootProps={{ grid: true, ...MULTIPLE, selectOnPress: true }} />,
      )

      await user.click(cell('ada', 'role'))
      await user.keyboard('{Shift>}')
      await user.click(cell('alan', 'role'))
      await user.keyboard('{/Shift}')
      expect(selected()).toEqual(['ada', 'grace', 'alan'])
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      '$modifier+press toggles one row and keeps the rest',
      async ({ modifier }) => {
        const { user } = await render(
          <Members
            rootProps={{
              grid: true,
              ...MULTIPLE,
              selectOnPress: true,
              defaultValue: ['ada', 'alan'],
            }}
          />,
        )

        await user.keyboard(`{${modifier}>}`)
        await user.click(cell('grace', 'role'))
        await user.keyboard(`{/${modifier}}`)
        expect(selected()).toEqual(['ada', 'grace', 'alan'])
        await user.keyboard(`{${modifier}>}`)
        await user.click(cell('ada', 'role'))
        await user.keyboard(`{/${modifier}}`)
        expect(selected()).toEqual(['grace', 'alan'])
      },
    )

    it('a press on a link in the row does not select it', async () => {
      const onClick = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true, selectOnPress: true }}
          options={{ extra: { 'grace-email': link(onClick) } }}
        />,
      )

      await user.click(screen.getByRole('link', { name: 'Profile' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual([])
      await user.click(cell('grace', 'role'))
      expect(selected()).toEqual(['grace'])
    })

    it('does not select when the press ends with selected text', async () => {
      const onValueChange = vi.fn()
      await render(
        <Members
          rootProps={{ grid: true, selectable: true, selectOnPress: true, onValueChange }}
        />,
      )
      onTestFinished(clearTextSelection)

      selectText(cell('grace', 'role'))
      await fireEvent.click(cell('grace', 'role'))
      expect(onValueChange).not.toHaveBeenCalled()
      clearTextSelection()
      await fireEvent.click(cell('grace', 'role'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a press does not select without selectOnPress', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ grid: true, selectable: true, onValueChange }} />,
      )

      await user.click(cell('grace', 'role'))
      expect(cell('grace', 'role')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })
  })

  describe('actions and links', () => {
    it('Enter on a cell without controls runs onAction, with the keyboard reason', async () => {
      const onAction = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true, onValueChange }}
          options={{ rowProps: { grace: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowRight}')
      await user.keyboard('{Enter}')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][0].reason).toBe('keyboard')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a press runs onAction without selectOnPress, with the pointer reason', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true }}
          options={{ rowProps: { grace: { onAction } } }}
        />,
      )

      await user.click(cell('grace', 'role'))
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][0].reason).toBe('pointer')
      expect(cell('grace', 'role')).toHaveFocus()
      expect(selected()).toEqual([])
    })

    it('a press with selectOnPress selects and runs no action', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true, selectOnPress: true }}
          options={{ rowProps: { grace: { onAction } } }}
        />,
      )

      await user.click(cell('grace', 'role'))
      expect(selected()).toEqual(['grace'])
      expect(onAction).not.toHaveBeenCalled()
    })

    it('Enter selects a selectable row without onAction, with the keyboard reason', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members rootProps={{ grid: true, selectable: true, onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(selected()).toEqual([])
      await user.keyboard('{Enter}')
      expect(selected()).toEqual(['grace'])
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('Space selects and does not run onAction', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true }}
          options={{ rowProps: { ada: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard(' ')
      expect(selected()).toEqual(['ada'])
      expect(onAction).not.toHaveBeenCalled()
    })

    it('does not run on a disabled row', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ disabled: ['grace'], rowProps: { grace: { onAction } } }}
        />,
      )

      await user.click(cell('grace', 'role'))
      expect(cell('grace', 'role')).toHaveFocus()
      await user.keyboard('{Enter} ')
      expect(onAction).not.toHaveBeenCalled()
    })

    it('runs on keydown', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Members rootProps={GRID} options={{ rowProps: { ada: { onAction } } }} />,
      )

      await user.tab()
      await fireEvent.keyDown(cell('ada', 'name'), { key: 'Enter' })
      expect(onAction).toHaveBeenCalledTimes(1)
    })

    it('never runs in table mode, and warns', async () => {
      const onAction = vi.fn()
      await expect(async () => {
        const { user } = await render(<Members options={{ rowProps: { grace: { onAction } } }} />)
        await wait(20)
        await user.click(cell('grace', 'role'))
        await user.click(cell('grace', 'name'))
      }).toWarnDev('onAction')
      expect(onAction).not.toHaveBeenCalled()
    })

    it('a link in a cell keeps its role and href, and Enter follows it', async () => {
      const onClick = vi.fn((event: Event) => event.preventDefault())
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={GRID}
          options={{ extra: { 'grace-email': link(onClick) }, rowProps: { grace: { onAction } } }}
        />,
      )

      const anchor = screen.getByRole('link', { name: 'Profile' })
      expect(anchor).toHaveAttribute('href', '#grace')
      expect(cell('grace', 'email')).toContainElement(anchor)
      await user.tab()
      await user.keyboard('{ArrowDown}{End}')
      expect(anchor).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('disabled', () => {
    it('Root disabled stops sorting, selection, actions and the tab stop', async () => {
      const onSortChange = vi.fn()
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{
            grid: true,
            disabled: true,
            ...MULTIPLE,
            selectOnPress: true,
            onSortChange,
            onValueChange,
          }}
          options={{
            sortable: true,
            checkbox: true,
            selectAll: true,
            rowProps: { grace: { onAction } },
          }}
        />,
      )

      expect(tabStops()).toEqual([])
      await user.click(sortTrigger('name'))
      await user.click(check('grace'))
      await user.click(screen.getByTestId('check-all'))
      await user.click(cell('grace', 'role'))
      expect(cell('grace', 'role')).not.toHaveFocus()
      // A disabled root's cells cannot take focus, and the test utils' keyDown wants the focused
      // element: the keys go to the cell as a script or a reader's virtual cursor would send them.
      await act(async () => {
        ;[{ key: 'Enter' }, { key: ' ' }, { key: 'a', ctrlKey: true }].forEach((init) => {
          cell('grace', 'role').dispatchEvent(
            new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }),
          )
        })
      })
      expect(onSortChange).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
      expect(check('grace')).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByTestId('check-all')).toHaveAttribute('aria-disabled', 'true')
      expect(sortTrigger('name')).toHaveAttribute('data-disabled')
    })

    it("a disabled row's RowCheckbox is aria-disabled and does not toggle", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, ...MULTIPLE, onValueChange }}
          options={{ checkbox: true, disabled: ['grace'] }}
        />,
      )

      expect(check('grace')).toHaveAttribute('aria-disabled', 'true')
      await user.click(check('grace'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(check('grace')).toHaveAttribute('aria-checked', 'false')
      await user.click(check('ada'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a disabled row is focusable but not selectable or actionable', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, ...MULTIPLE, onValueChange }}
          options={{ disabled: ['grace'], rowProps: { grace: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(cell('grace', 'name')).toHaveFocus()
      await user.keyboard(' {Enter}{Shift>} {/Shift}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('prop: virtualized', () => {
    it('sets aria-rowcount from the header, rows and footer counts', async () => {
      await render(<Windowed footer />)

      expect(table()).toHaveAttribute('aria-rowcount', String(1 + MANY.length + 1))
    })

    it('sets aria-rowindex on header, body and footer rows', async () => {
      await render(<Windowed first={40} footer />)

      expect(row('head')).toHaveAttribute('aria-rowindex', '1')
      expect(row('r40')).toHaveAttribute('aria-rowindex', '42')
      expect(row('r47')).toHaveAttribute('aria-rowindex', '49')
      expect(row('foot')).toHaveAttribute('aria-rowindex', '102')
      expect(row('r40')).not.toHaveAttribute('aria-posinset')
      expect(row('r40')).not.toHaveAttribute('aria-setsize')
    })

    it('sets neither aria-rowcount nor aria-rowindex without virtualized', async () => {
      await render(<Members rootProps={GRID} options={{ footer: true }} />)

      expect(table()).not.toHaveAttribute('aria-rowcount')
      screen.getAllByRole('row').forEach((element) => {
        expect(element).not.toHaveAttribute('aria-rowindex')
      })
    })

    it('restores focus by value after sorting offscreen rows', async () => {
      const { user, setProps } = await render(<Windowed first={0} onHighlighted={vi.fn()} />)
      await user.tab()
      expect(cell('r0', 'name')).toHaveFocus()
      await setProps({ first: 40 })
      const data = [MANY[1], MANY[0], ...MANY.slice(2)]
      await setProps({ first: 0, rootProps: { rows: data } })
      await waitFor(() => expect(cell('r0', 'name')).toHaveFocus())
    })

    it('calls onRowHighlighted for an unmounted row and focuses the same column once it mounts', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(queryRow('r8')).toBe(null)
      for (let index = 1; index < WINDOW; index += 1) {
        await user.keyboard('{ArrowDown}')
      }
      expect(cell('r7', 'role')).toHaveFocus()
      expect(onHighlighted).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown}')
      expect(onHighlighted).toHaveBeenCalledTimes(1)
      expect(onHighlighted.mock.calls[0][0]).toBe('r8')
      expect(onHighlighted.mock.calls[0][1]).toMatchObject({ index: 8, reason: 'keyboard' })
      await waitFor(() => {
        expect(cell('r8', 'role')).toHaveFocus()
      })
    })

    it('Ctrl+End reaches the last of rows', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)

      await user.tab()
      expect(queryRow('r99')).toBe(null)
      await user.keyboard('{Control>}{End}{/Control}')
      expect(onHighlighted).toHaveBeenLastCalledWith('r99', expect.objectContaining({ index: 99 }))
      await waitFor(() => {
        expect(cell('r99', 'email')).toHaveFocus()
      })
    })

    it('select-all selects all rows, mounted or not', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Windowed rootProps={{ ...MULTIPLE, onValueChange }} />)

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual(MANY)
    })

    it('Ctrl+Shift+End selects over unmounted rows', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Windowed rootProps={{ ...MULTIPLE, onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown} ')
      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['r3'])
      await user.keyboard('{Control>}{Shift>}{End}{/Shift}{/Control}')
      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(MANY.slice(3))
      await waitFor(() => {
        expect(cell('r99', 'name')).toHaveFocus()
      })
    })

    it('skips the rows isRowDisabled names', async () => {
      const onValueChange = vi.fn()
      const disabled = new Set(['r50', 'r60'])
      const { user } = await render(
        <Windowed
          rootProps={{
            ...MULTIPLE,
            onValueChange,
            isRowDisabled: (value: string) => disabled.has(value),
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(onValueChange.mock.calls[0][0]).toEqual(MANY.filter((value) => !disabled.has(value)))
    })
  })

  describe('columnCount and columnIndex', () => {
    it('sets aria-colcount and aria-colindex from the props', async () => {
      await render(
        <Members
          rootProps={{ columnCount: 6 }}
          options={{ footer: true, columnIndexes: { name: 0, role: 2, email: 5 } }}
        />,
      )

      expect(table()).toHaveAttribute('aria-colcount', '6')
      expect(cell('head', 'name')).toHaveAttribute('aria-colindex', '1')
      expect(cell('ada', 'name')).toHaveAttribute('aria-colindex', '1')
      expect(cell('ada', 'role')).toHaveAttribute('aria-colindex', '3')
      expect(cell('ada', 'email')).toHaveAttribute('aria-colindex', '6')
      expect(cell('foot', 'email')).toHaveAttribute('aria-colindex', '6')
    })

    it('sets neither without columnCount', async () => {
      await render(<Members options={{ columnIndexes: { name: 0, role: 2, email: 5 } }} />)

      expect(table()).not.toHaveAttribute('aria-colcount')
      allCells().forEach((element) => {
        expect(element).not.toHaveAttribute('aria-colindex')
      })
    })

    it('keeps navigation in DOM order whatever the indexes', async () => {
      const { user } = await render(
        <Members
          rootProps={{ grid: true, columnCount: 6 }}
          options={{ columnIndexes: { name: 5, role: 0, email: 2 } }}
        />,
      )

      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'role')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'email')).toHaveFocus()
    })
  })

  describe('Empty', () => {
    it('renders only while the body has no rows', async () => {
      const { setProps } = await render(<Members rows={[]} empty={emptyRow()} />)

      expect(screen.getByTestId('empty').textContent).toBe('No members')
      expect(screen.getByTestId('empty').tagName).toBe('TR')
      expect(screen.getByTestId('empty')).toHaveAttribute('role', 'row')
      expect(screen.getByTestId('body')).toContainElement(screen.getByTestId('empty'))
      await setProps({ rows: ['ada'], empty: emptyRow() })
      expect(screen.queryByTestId('empty')).toBe(null)
      await setProps({ rows: [], empty: emptyRow() })
      expect(screen.getByTestId('empty')).toBeInTheDocument()
    })

    it('sets data-empty on the root while the body has no rows', async () => {
      const { setProps } = await render(<Members rows={['ada']} empty={emptyRow()} />)

      expect(table()).not.toHaveAttribute('data-empty')
      await setProps({ rows: [], empty: emptyRow() })
      expect(table()).toHaveAttribute('data-empty')
    })

    it('is not focused by arrows and takes no tabindex', async () => {
      const { user } = await render(<Members rootProps={GRID} rows={[]} empty={emptyRow()} />)

      expect(screen.getByTestId('empty')).not.toHaveAttribute('tabindex')
      expect(screen.getByTestId('empty-cell')).not.toHaveAttribute('tabindex')
      await user.tab()
      expect(cell('head', 'name')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(cell('head', 'name')).toHaveFocus()
    })

    it('its button is reachable by Tab', async () => {
      const { user } = await render(
        <Members rootProps={GRID} rows={[]} empty={emptyRow('Invite')} />,
      )

      await user.click(button('After'))
      await user.tab({ shift: true })
      expect(button('Invite')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })
  })

  describe('pagination composition', () => {
    it("moves the tab stop to the same column of the new page's first row after a page change", async () => {
      const { user } = await render(<Paged />)

      await user.tab()
      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(cell('m0', 'role')).toHaveFocus()
      await user.click(button('Next page'))
      expect(queryRow('m0')).toBe(null)
      await waitFor(() => {
        expect(tabStops()).toEqual(['cell-m5-role'])
      })
    })

    it('Tab from Pagination back into the grid lands on the tab stop', async () => {
      const { user } = await render(<Paged />)

      await user.tab()
      await user.tab()
      await user.keyboard('{ArrowRight}')
      await user.click(button('Next page'))
      expect(button('Next page')).toHaveFocus()
      await user.tab({ shift: true })
      expect(cell('m5', 'role')).toHaveFocus()
    })
  })

  describe('RTL', () => {
    it("swaps Right and Left between cells and between a cell's controls", async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Members rootProps={GRID} options={{ actions: true }} />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(cell('ada', 'role')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'name')).toHaveFocus()
      await user.keyboard('{End}{F2}')
      expect(edit('ada')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(remove('ada')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(edit('ada')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('ada', 'actions')).toHaveFocus()
    })
  })

  describe('composition', () => {
    it("a row rendered as ContextMenu.Trigger opens its menu on contextmenu, and the menu's arrow keys do not move cells", async () => {
      const { user } = await render(
        <DataTable.Root aria-label="Members" data-testid="table" grid>
          <DataTable.Body>
            <ContextMenu.Root>
              <DataTable.Row
                value="ada"
                data-testid="row-ada"
                render={<ContextMenu.Trigger render={<tr />} />}
              >
                <DataTable.RowHeader data-testid="cell-ada-name">Ada Lovelace</DataTable.RowHeader>
              </DataTable.Row>
              <ContextMenu.Portal>
                <ContextMenu.Positioner>
                  <ContextMenu.Popup data-testid="context-menu">
                    <ContextMenu.Item>Rename</ContextMenu.Item>
                    <ContextMenu.Item>Remove</ContextMenu.Item>
                  </ContextMenu.Popup>
                </ContextMenu.Positioner>
              </ContextMenu.Portal>
            </ContextMenu.Root>
            <DataTable.Row value="grace" data-testid="row-grace">
              <DataTable.RowHeader data-testid="cell-grace-name">Grace Hopper</DataTable.RowHeader>
            </DataTable.Row>
          </DataTable.Body>
        </DataTable.Root>,
      )

      expect(row('ada')).toHaveAttribute('role', 'row')
      expect(screen.queryByTestId('context-menu')).toBe(null)
      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      await fireEvent.contextMenu(row('ada'), { clientX: 10, clientY: 10, button: 2 })
      const popup = await screen.findByTestId('context-menu')
      await waitFor(() => {
        expect(popup.contains(document.activeElement)).toBe(true)
      })
      await user.keyboard('{ArrowDown}')
      expect(popup.contains(document.activeElement)).toBe(true)
      expect(cell('grace', 'name')).not.toHaveFocus()
    })

    it('a Menu trigger in a cell opens without selecting the row', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(
        <Members
          rootProps={{ grid: true, selectable: true, selectOnPress: true, onValueChange }}
          options={{
            actions: true,
            extra: { 'grace-actions': actionsMenu() },
            rowProps: { grace: { onAction } },
          }}
        />,
      )

      await user.click(screen.getByTestId('menu-trigger'))
      expect(await screen.findByTestId('menu')).toBeInTheDocument()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })
  })

  describe('server rendering', () => {
    it('the server markup has one tab stop, on the first cell of the selected row, and the status region after the table', async () => {
      await renderToString(
        <Members rootProps={{ grid: true, selectable: true, defaultValue: 'alan' }} />,
      )

      expect(tabStops()).toEqual(['cell-alan-name'])
      allCells()
        .filter((element) => element !== cell('alan', 'name'))
        .forEach((element) => {
          expect(element).not.toHaveAttribute('tabindex')
        })
      expect(status()).toHaveAttribute('role', 'status')
    })

    it('the server markup has no tab stop in table mode', async () => {
      await renderToString(<Members />)

      allCells().forEach((element) => {
        expect(element).not.toHaveAttribute('tabindex')
      })
    })

    it('hydrates without a mismatch and keeps the first body cell as the tab stop', async () => {
      const { hydrate } = await renderToString(<Members rootProps={GRID} />)

      expect(tabStops()).toEqual(['cell-ada-name'])
      await hydrate()
      await waitFor(() => {
        expect(cell('grace', 'name')).toHaveAttribute('tabindex', '-1')
      })
      expect(tabStops()).toEqual(['cell-ada-name'])
    })

    it('keeps the server’s cells when it hydrates', async () => {
      const { hydrate } = await renderToString(<Members rootProps={GRID} />)

      const server = cell('ada', 'name')
      await hydrate()
      expect(cell('ada', 'name')).toBe(server)
    })
  })

  describe('development warnings', () => {
    it('does not warn for a named table whose rows have a RowHeader', async () => {
      await expect(async () => {
        await render(
          <Members
            rootProps={{ grid: true, ...MULTIPLE }}
            options={{ checkbox: true, selectAll: true, sortable: true, footer: true }}
          />,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the table has no accessible name', async () => {
      await expect(async () => {
        await render(<Members options={{ caption: false }} />)
        await wait(20)
      }).toWarnDev('accessible name')
    })

    it('warns for a ColumnHeader holding a SortTrigger without column', async () => {
      await expect(async () => {
        await render(
          <DataTable.Root aria-label="Members">
            <DataTable.Header>
              <DataTable.Row>
                <DataTable.ColumnHeader>
                  <DataTable.SortTrigger>Name</DataTable.SortTrigger>
                </DataTable.ColumnHeader>
              </DataTable.Row>
            </DataTable.Header>
            <DataTable.Body>{renderRows(['ada'], {})}</DataTable.Body>
          </DataTable.Root>,
        )
        await wait(20)
      }).toWarnDev('column')
    })

    it.each([
      {
        name: 'rows with unequal cell counts',
        children: (
          <DataTable.Row value="grace">
            <DataTable.RowHeader>Grace Hopper</DataTable.RowHeader>
          </DataTable.Row>
        ),
      },
      {
        name: 'a cell spanning two rows',
        children: (
          <DataTable.Row value="grace">
            <DataTable.RowHeader>Grace Hopper</DataTable.RowHeader>
            <DataTable.Cell>Editor</DataTable.Cell>
            <DataTable.Cell rowSpan={2}>grace@example.com</DataTable.Cell>
          </DataTable.Row>
        ),
      },
    ])('warns for $name in grid mode', async ({ children }) => {
      await expect(async () => {
        await render(
          <DataTable.Root aria-label="Members" grid>
            <DataTable.Body>
              {renderRows(['ada'], {})}
              {children}
            </DataTable.Body>
          </DataTable.Root>,
        )
        await wait(20)
      }).toWarnDev('DataTable')
    })

    it('does not warn for spans in table mode', async () => {
      await expect(async () => {
        await render(
          <DataTable.Root aria-label="Members">
            <DataTable.Body>
              {renderRows(['ada'], {})}
              <DataTable.Row value="grace">
                <DataTable.RowHeader>Grace Hopper</DataTable.RowHeader>
                <DataTable.Cell colSpan={2}>Editor</DataTable.Cell>
              </DataTable.Row>
            </DataTable.Body>
          </DataTable.Root>,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns for onAction in table mode', async () => {
      await expect(async () => {
        await render(<Members options={{ rowProps: { ada: { onAction: () => {} } } }} />)
        await wait(20)
      }).toWarnDev('onAction')
    })

    it('warns for a selectable table without a RowHeader', async () => {
      await expect(async () => {
        await render(
          <DataTable.Root aria-label="Members" grid selectable>
            <DataTable.Body>
              <DataTable.Row value="ada">
                <DataTable.Cell>Ada Lovelace</DataTable.Cell>
              </DataTable.Row>
            </DataTable.Body>
          </DataTable.Root>,
        )
        await wait(20)
      }).toWarnDev('RowHeader')
    })

    it('warns for a selectable table-mode row with no RowCheckbox and no selectOnPress', async () => {
      await expect(async () => {
        await render(<Members rootProps={{ selectable: true }} />)
        await wait(20)
      }).toWarnDev('RowCheckbox')
    })

    it('warns for a SelectAllCheckbox without multiple', async () => {
      await expect(async () => {
        await render(
          <Members
            rootProps={{ selectable: true }}
            options={{ checkbox: true, selectAll: true }}
          />,
        )
        await wait(20)
      }).toWarnDev('multiple')
    })

    it('warns for a virtualized row without index', async () => {
      await expect(async () => {
        await render(
          <DataTable.Root aria-label="Members" grid virtualized rows={['ada']}>
            <DataTable.Body>
              <DataTable.Row value="ada">
                <DataTable.RowHeader>Ada Lovelace</DataTable.RowHeader>
              </DataTable.Row>
            </DataTable.Body>
          </DataTable.Root>,
        )
        await wait(20)
      }).toWarnDev('index')
    })
  })

  describe('prop: labels', () => {
    it('replaces a text', async () => {
      const { user } = await render(
        <Members
          rootProps={{ labels: { sortedAscending: 'Ordered by {column}' } }}
          options={{ sortable: true }}
        />,
      )

      await user.click(sortTrigger('role'))
      await waitFor(() => {
        expect(announced()).toBe('Ordered by Role')
      })
    })

    it('an empty text is silent', async () => {
      const { user } = await render(
        <Members rootProps={{ labels: { sortedAscending: '' } }} options={{ sortable: true }} />,
      )

      await user.click(sortTrigger('role'))
      expect(cell('head', 'role')).toHaveAttribute('aria-sort', 'ascending')
      await settle()
      expect(announced()).toBe('')
    })

    it('uses the singular key for one row and the plural key for several', async () => {
      const labels = { selectedCount: '{count} picked', selectedCountOne: 'One picked' }
      const { user } = await render(<Members rootProps={{ grid: true, ...MULTIPLE, labels }} />)

      await user.tab()
      await user.keyboard(' {Shift>}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['ada', 'grace'])
      await waitFor(() => {
        expect(announced()).toBe('2 picked')
      })
      await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
      expect(selected()).toEqual(['ada'])
      await waitFor(() => {
        expect(announced()).toBe('One picked')
      })
    })

    it('renames the checkboxes', async () => {
      await render(
        <Members
          rootProps={{ ...MULTIPLE, labels: { selectRow: 'Pick', selectAll: 'Pick all' } }}
          options={{ checkbox: true, selectAll: true }}
        />,
      )

      expect(screen.getByRole('checkbox', { name: 'Pick Ada Lovelace' })).toBe(check('ada'))
      expect(screen.getByRole('checkbox', { name: 'Pick all' })).toBe(
        screen.getByTestId('check-all'),
      )
    })
  })
})
