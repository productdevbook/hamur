import * as React from 'react'
import { DataTable } from '@base-ui/react/data-table'
import { act, screen } from '@mui/internal-test-utils'

export const NAMES: Record<string, string> = {
  ada: 'Ada Lovelace',
  grace: 'Grace Hopper',
  alan: 'Alan Turing',
  linus: 'Linus Torvalds',
  margaret: 'Margaret Hamilton',
}

const ROLES: Record<string, string> = {
  ada: 'Admin',
  grace: 'Editor',
  alan: 'Viewer',
  linus: 'Editor',
  margaret: 'Admin',
}

export const TITLES: Record<string, string> = {
  name: 'Name',
  role: 'Role',
  email: 'Email',
  actions: 'Actions',
}

/** Ada Lovelace, Grace Hopper, Alan Turing, Linus Torvalds, Margaret Hamilton */
export const MEMBERS = ['ada', 'grace', 'alan', 'linus', 'margaret'] as const

export const nameOf = (value: string) => NAMES[value] ?? `Member ${value}`
export const roleOf = (value: string) => ROLES[value] ?? 'Viewer'
export const emailOf = (value: string) => `${value}@example.com`

/** `count` rows `m0`, `m1`, … named "Member m0", "Member m1", … */
export const members = (count: number) => Array.from({ length: count }, (_, index) => `m${index}`)

export interface TableOptions {
  /** A first column whose body cells hold a RowCheckbox (`check-<row>`). */
  checkbox?: boolean
  /** The SelectAllCheckbox (`check-all`) in the checkbox column's header. */
  selectAll?: boolean
  /** Headers whose text is a SortTrigger (`sort-<column>`) with a SortIndicator (every one with `true`). */
  sortable?: boolean | readonly string[]
  /** Props of the SortTrigger of a column. */
  triggerProps?: Record<string, Record<string, any>>
  /** Props of the ColumnHeader of a column. */
  headerProps?: Record<string, Record<string, any>>
  /** A last Actions column; the rows listed (every row with `true`) get an Edit and a Delete button. */
  actions?: boolean | readonly string[]
  footer?: boolean
  /** The Caption "Members"; on by default. */
  caption?: boolean
  disabled?: readonly string[]
  /** Props of a row, by value; `head` and `foot` are the header and footer rows. */
  rowProps?: Record<string, Record<string, any>>
  /** Rendered at the end of a cell, keyed `<row>-<column>`. */
  extra?: Record<string, any>
  /** `columnIndex` of every cell of a column. */
  columnIndexes?: Record<string, number>
}

const listed = (option: boolean | readonly string[] | undefined, value: string) =>
  option === true || (Array.isArray(option) && option.includes(value))

export function columnsOf(options: TableOptions) {
  return [
    ...(options.checkbox ? ['select'] : []),
    'name',
    'role',
    'email',
    ...(options.actions ? ['actions'] : []),
  ]
}

function cellProps(row: string, column: string, options: TableOptions) {
  return {
    'data-testid': `cell-${row}-${column}`,
    ...(options.columnIndexes ? { columnIndex: options.columnIndexes[column] } : {}),
  }
}

function headerCell(column: string, options: TableOptions) {
  const extra = options.extra?.[`head-${column}`]
  if (column === 'select') {
    return (
      <DataTable.ColumnHeader key={column} {...cellProps('head', column, options)}>
        {options.selectAll ? (
          <DataTable.SelectAllCheckbox data-testid="check-all">
            <DataTable.CheckboxIndicator data-testid="indicator-all" />
          </DataTable.SelectAllCheckbox>
        ) : null}
        {extra}
      </DataTable.ColumnHeader>
    )
  }
  return (
    <DataTable.ColumnHeader
      key={column}
      column={column}
      {...cellProps('head', column, options)}
      {...options.headerProps?.[column]}
    >
      {listed(options.sortable, column) ? (
        <DataTable.SortTrigger data-testid={`sort-${column}`} {...options.triggerProps?.[column]}>
          {TITLES[column]}
          <DataTable.SortIndicator data-testid={`indicator-${column}`} />
        </DataTable.SortTrigger>
      ) : (
        TITLES[column]
      )}
      {extra}
    </DataTable.ColumnHeader>
  )
}

function bodyCell(value: string, column: string, options: TableOptions) {
  const extra = options.extra?.[`${value}-${column}`]
  const props = cellProps(value, column, options)
  switch (column) {
    case 'select':
      return (
        <DataTable.Cell key={column} {...props}>
          <DataTable.RowCheckbox data-testid={`check-${value}`}>
            <DataTable.CheckboxIndicator data-testid={`indicator-${value}`} />
          </DataTable.RowCheckbox>
          {extra}
        </DataTable.Cell>
      )
    case 'name':
      return (
        <DataTable.RowHeader key={column} {...props}>
          {nameOf(value)}
          {extra}
        </DataTable.RowHeader>
      )
    case 'role':
      return (
        <DataTable.Cell key={column} {...props}>
          {roleOf(value)}
          {extra}
        </DataTable.Cell>
      )
    case 'email':
      return (
        <DataTable.Cell key={column} {...props}>
          {emailOf(value)}
          {extra}
        </DataTable.Cell>
      )
    default:
      return (
        <DataTable.Cell key={column} {...props}>
          {listed(options.actions, value) ? (
            <button type="button" data-testid={`edit-${value}`}>
              Edit
            </button>
          ) : null}
          {listed(options.actions, value) ? (
            <button type="button" data-testid={`delete-${value}`}>
              Delete
            </button>
          ) : null}
          {extra}
        </DataTable.Cell>
      )
  }
}

/** A body Row per value: the columns of `columnsOf(options)`, the name as its RowHeader. */
export function renderRows(values: readonly string[], options: TableOptions = {}): any[] {
  const columns = columnsOf(options)
  return values.map((value) => (
    <DataTable.Row
      key={value}
      value={value}
      disabled={options.disabled?.includes(value) ? true : undefined}
      data-testid={`row-${value}`}
      {...options.rowProps?.[value]}
    >
      {columns.map((column) => bodyCell(value, column, options))}
    </DataTable.Row>
  ))
}

/** The members table between an optional Before button and an After button. */
export function Members(props: {
  rootProps?: Record<string, any>
  options?: TableOptions
  rows?: readonly string[]
  before?: boolean
  empty?: any
  after?: any
}) {
  const { rootProps = {}, options = {}, rows = MEMBERS, before = false, empty, after } = props
  const columns = columnsOf(options)
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      <DataTable.Root data-testid="table" {...rootProps}>
        {options.caption === false ? null : (
          <DataTable.Caption data-testid="caption">Members</DataTable.Caption>
        )}
        <DataTable.Header data-testid="header">
          <DataTable.Row data-testid="row-head" {...options.rowProps?.head}>
            {columns.map((column) => headerCell(column, options))}
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body data-testid="body">
          {renderRows(rows, options)}
          {empty}
        </DataTable.Body>
        {options.footer ? (
          <DataTable.Footer data-testid="footer">
            <DataTable.Row data-testid="row-foot" {...options.rowProps?.foot}>
              {columns.map((column) => (
                <DataTable.Cell key={column} {...cellProps('foot', column, options)}>
                  {column === 'name' ? 'Total' : null}
                  {column === 'role' ? `${rows.length} members` : null}
                </DataTable.Cell>
              ))}
            </DataTable.Row>
          </DataTable.Footer>
        ) : null}
      </DataTable.Root>
      {after ?? <button type="button">After</button>}
    </div>
  )
}

/** An Empty row whose one cell spans the three columns, with an optional button. */
export function emptyRow(button?: string) {
  return (
    <DataTable.Empty data-testid="empty">
      <DataTable.Cell colSpan={3} data-testid="empty-cell">
        No members
        {button ? <button type="button">{button}</button> : null}
      </DataTable.Cell>
    </DataTable.Empty>
  )
}

/** 100 values `r0` … `r99`, named "Member r0" … */
export const MANY = Array.from({ length: 100 }, (_, index) => `r${index}`)
export const WINDOW = 8
const windowFor = (index: number) => Math.min(Math.max(index - 3, 0), MANY.length - WINDOW)

/** A grid of 100 rows of which `WINDOW` are mounted; the window follows `onRowHighlighted`. */
export function Windowed(props: {
  first?: number
  footer?: boolean
  onHighlighted?: (row: unknown, details: { index: number }) => void
  rootProps?: Record<string, any>
}) {
  const { first = 0, footer = false, onHighlighted, rootProps = {} } = props
  const [requested, setRequested] = React.useState<number | null>(null)
  const start = requested ?? first
  const data: typeof MANY = rootProps.rows ?? MANY
  const columns = ['name', 'role', 'email']
  return (
    <DataTable.Root
      aria-label="Rows"
      data-testid="table"
      grid
      rows={MANY}
      virtualized
      onRowHighlighted={(value: unknown, details: { index: number }) => {
        onHighlighted?.(value, details)
        setRequested(windowFor(details.index))
      }}
      {...rootProps}
    >
      <DataTable.Header>
        <DataTable.Row data-testid="row-head">
          {columns.map((column) => (
            <DataTable.ColumnHeader
              key={column}
              column={column}
              data-testid={`cell-head-${column}`}
            >
              {TITLES[column]}
            </DataTable.ColumnHeader>
          ))}
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body>
        {data.slice(start, start + WINDOW).map((value, offset) => (
          <DataTable.Row
            key={value}
            value={value}
            index={start + offset}
            data-testid={`row-${value}`}
          >
            <DataTable.RowHeader data-testid={`cell-${value}-name`}>
              {nameOf(value)}
            </DataTable.RowHeader>
            <DataTable.Cell data-testid={`cell-${value}-role`}>{roleOf(value)}</DataTable.Cell>
            <DataTable.Cell data-testid={`cell-${value}-email`}>{emailOf(value)}</DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable.Body>
      {footer ? (
        <DataTable.Footer>
          <DataTable.Row data-testid="row-foot">
            {columns.map((column) => (
              <DataTable.Cell key={column} data-testid={`cell-foot-${column}`} />
            ))}
          </DataTable.Row>
        </DataTable.Footer>
      ) : null}
    </DataTable.Root>
  )
}

export const table = () => screen.getByTestId('table')
export const row = (value: string) => screen.getByTestId(`row-${value}`)
export const queryRow = (value: string) => screen.queryByTestId(`row-${value}`)
export const cell = (value: string, column: string) => screen.getByTestId(`cell-${value}-${column}`)
export const sortTrigger = (column: string) => screen.getByTestId(`sort-${column}`)
export const indicator = (key: string) => screen.getByTestId(`indicator-${key}`)
export const check = (value: string) => screen.getByTestId(`check-${value}`)
export const edit = (value: string) => screen.getByTestId(`edit-${value}`)
export const remove = (value: string) => screen.getByTestId(`delete-${value}`)
export const button = (name: string) => screen.getByRole('button', { name })
const testIdOf = (element: Element) => element.getAttribute('data-testid') ?? ''
/** The body rows' values, in document order. */
export const rows = () =>
  screen
    .getAllByRole('row')
    .map(testIdOf)
    .filter((id) => id.startsWith('row-') && id !== 'row-head' && id !== 'row-foot')
    .map((id) => id.slice('row-'.length))
/** The rows with `data-selected`. */
export const selected = () =>
  screen
    .getAllByRole('row')
    .filter((element) => element.hasAttribute('data-selected'))
    .map((element) => testIdOf(element).replace(/^row-/, ''))
export const allCells = () => Array.from(table().querySelectorAll('[data-testid^="cell-"]'))
/** The `data-testid` of every cell with `tabindex="0"`. */
export const tabStops = () =>
  allCells()
    .filter((element) => element.getAttribute('tabindex') === '0')
    .map(testIdOf)
export const sorted = (values: readonly string[]) => values.toSorted()
export const status = () => table().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')

/** Selects the first three characters of an element's first text node, as a drag would. */
export function selectText(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode: (text) =>
      (text.textContent ?? '').length >= 3 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
  })
  const node = walker.nextNode()!
  const range = document.createRange()
  range.setStart(node, 0)
  range.setEnd(node, 3)
  const selection = window.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
}

export function clearTextSelection() {
  window.getSelection()!.removeAllRanges()
}

/** Moves focus to an element the way a reader's cursor or a script would. */
export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
