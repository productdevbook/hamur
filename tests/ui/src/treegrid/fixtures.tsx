import * as React from 'react'
import { Treegrid } from '@base-ui/react/treegrid'
import { act, screen } from '@mui/internal-test-utils'

/**
 * The files of the treegrid's fixture: `src` (with `app.ts` and `lib`, which holds `util.ts`),
 * `docs` (children not loaded: `null`), `test` (with `spec.ts`) and the leaf `readme`.
 */
export const CHILDREN: Record<string, readonly string[] | null | undefined> = {
  src: ['app', 'lib'],
  lib: ['util'],
  docs: null,
  test: ['spec'],
}

export const NAMES: Record<string, string> = {
  src: 'src',
  app: 'app.ts',
  lib: 'lib',
  util: 'util.ts',
  docs: 'docs',
  test: 'test',
  spec: 'spec.ts',
  readme: 'README.md',
  guide: 'guide.md',
  api: 'api.md',
}

const SIZES: Record<string, string> = {
  app: '2 KB',
  util: '1 KB',
  spec: '3 KB',
  readme: '4 KB',
  guide: '5 KB',
  api: '6 KB',
}

export const FILES = ['src', 'docs', 'test', 'readme'] as const

export const nameOf = (value: string) => NAMES[value] ?? `File ${value}`
const sizeOf = (value: string) => SIZES[value] ?? '--'

export const getItemChildren = (value: string) => CHILDREN[value]

export interface FilesOptions {
  /** A RowCheckbox (`check-<row>`) in each row header. */
  checkbox?: boolean
  /** The SelectAllCheckbox (`check-all`) in the Name header. */
  selectAll?: boolean
  /** The Name header's text is a SortTrigger (`sort-name`) with a SortIndicator. */
  sortable?: boolean
  /** A last Actions column with an Open and a Delete button in every body row. */
  actions?: boolean
  /** RowToggle's `keepMounted`. */
  keepToggles?: boolean
  footer?: boolean
  /** The Caption "Files"; on by default. */
  caption?: boolean
  /** Props of a body row, by value. */
  rowProps?: Record<string, Record<string, any>>
  /** `columnIndex` of every cell. */
  columnIndexes?: boolean
}

export function columnsOf(options: FilesOptions) {
  return ['name', 'size', ...(options.actions ? ['actions'] : [])]
}

function cellProps(row: string, column: string, index: number, options: FilesOptions) {
  return {
    'data-testid': `cell-${row}-${column}`,
    ...(options.columnIndexes ? { columnIndex: index } : {}),
  }
}

/** A body Row of the visible row Body gives: the name with its toggle, the size, the actions. */
export function renderRow(row: any, options: FilesOptions = {}) {
  const value = row.value as string
  const columns = columnsOf(options)
  return (
    <Treegrid.Row row={row} data-testid={`row-${value}`} {...options.rowProps?.[value]}>
      {columns.map((column, index) => {
        const props = cellProps(value, column, index, options)
        if (column === 'name') {
          return (
            <Treegrid.RowHeader key={column} {...props}>
              <Treegrid.RowToggle
                data-testid={`toggle-${value}`}
                keepMounted={options.keepToggles ? true : undefined}
              />
              {options.checkbox ? (
                <Treegrid.RowCheckbox data-testid={`check-${value}`}>
                  <Treegrid.CheckboxIndicator data-testid={`indicator-${value}`} />
                </Treegrid.RowCheckbox>
              ) : null}
              {nameOf(value)}
            </Treegrid.RowHeader>
          )
        }
        if (column === 'size') {
          return (
            <Treegrid.Cell key={column} {...props}>
              {sizeOf(value)}
            </Treegrid.Cell>
          )
        }
        return (
          <Treegrid.Cell key={column} {...props}>
            <button type="button" data-testid={`open-${value}`}>
              Open
            </button>
            <button type="button" data-testid={`delete-${value}`}>
              Delete
            </button>
          </Treegrid.Cell>
        )
      })}
    </Treegrid.Row>
  )
}

/** The files treegrid between an optional Before button and an After button. */
export function Files(props: {
  rootProps?: Record<string, any>
  options?: FilesOptions
  items?: readonly string[]
  before?: boolean
  empty?: boolean
}) {
  const { rootProps = {}, options = {}, items = FILES, before = false, empty = false } = props
  const columns = columnsOf(options)
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      <Treegrid.Root
        data-testid="table"
        items={items}
        getItemChildren={getItemChildren}
        itemToStringLabel={nameOf}
        {...rootProps}
      >
        {options.caption === false ? null : (
          <Treegrid.Caption data-testid="caption">Files</Treegrid.Caption>
        )}
        <Treegrid.Header data-testid="header">
          <Treegrid.Row data-testid="row-head">
            {columns.map((column, index) => (
              <Treegrid.ColumnHeader
                key={column}
                column={column}
                {...cellProps('head', column, index, options)}
              >
                {column === 'name' && options.selectAll ? (
                  <Treegrid.SelectAllCheckbox data-testid="check-all">
                    <Treegrid.CheckboxIndicator data-testid="indicator-all" />
                  </Treegrid.SelectAllCheckbox>
                ) : null}
                {column === 'name' && options.sortable ? (
                  <Treegrid.SortTrigger data-testid="sort-name">
                    Name
                    <Treegrid.SortIndicator data-testid="indicator-name" />
                  </Treegrid.SortTrigger>
                ) : (
                  { name: 'Name', size: 'Size', actions: 'Actions' }[column]
                )}
              </Treegrid.ColumnHeader>
            ))}
          </Treegrid.Row>
        </Treegrid.Header>
        <Treegrid.Body data-testid="body">
          {(row: any) => renderRow(row, options)}
          {empty ? (
            <Treegrid.Empty data-testid="empty">
              <Treegrid.Cell colSpan={columns.length} data-testid="empty-cell">
                No files
              </Treegrid.Cell>
            </Treegrid.Empty>
          ) : null}
        </Treegrid.Body>
        {options.footer ? (
          <Treegrid.Footer data-testid="footer">
            <Treegrid.Row data-testid="row-foot">
              {columns.map((column, index) => (
                <Treegrid.Cell key={column} {...cellProps('foot', column, index, options)}>
                  {column === 'name' ? 'Total' : null}
                </Treegrid.Cell>
              ))}
            </Treegrid.Row>
          </Treegrid.Footer>
        ) : null}
      </Treegrid.Root>
      <button type="button">After</button>
    </div>
  )
}

/** 100 top-level files `f0` … `f99`, of which `WINDOW` rows are mounted, from `onRowHighlighted`. */
export const MANY = Array.from({ length: 100 }, (_, index) => `f${index}`)
export const WINDOW = 8
const windowFor = (index: number) => Math.min(Math.max(index - 3, 0), MANY.length - WINDOW)

export function Windowed(props: { onHighlighted?: (item: unknown, index: number) => void }) {
  const [start, setStart] = React.useState(0)
  return (
    <Treegrid.Root
      aria-label="Many"
      data-testid="table"
      items={MANY}
      virtualized
      onRowHighlighted={(item: unknown, details: { index: number }) => {
        props.onHighlighted?.(item, details.index)
        setStart(windowFor(details.index))
      }}
    >
      <Treegrid.Header>
        <Treegrid.Row data-testid="row-head">
          <Treegrid.ColumnHeader data-testid="cell-head-name">Name</Treegrid.ColumnHeader>
          <Treegrid.ColumnHeader data-testid="cell-head-size">Size</Treegrid.ColumnHeader>
        </Treegrid.Row>
      </Treegrid.Header>
      <Treegrid.Body>
        {(row: any, index: number) =>
          index >= start && index < start + WINDOW ? (
            <Treegrid.Row row={row} index={index} data-testid={`row-${row.value}`}>
              <Treegrid.RowHeader data-testid={`cell-${row.value}-name`}>
                {nameOf(row.value)}
              </Treegrid.RowHeader>
              <Treegrid.Cell data-testid={`cell-${row.value}-size`}>
                {sizeOf(row.value)}
              </Treegrid.Cell>
            </Treegrid.Row>
          ) : null
        }
      </Treegrid.Body>
    </Treegrid.Root>
  )
}

export const table = () => screen.getByTestId('table')
export const row = (value: string) => screen.getByTestId(`row-${value}`)
export const queryRow = (value: string) => screen.queryByTestId(`row-${value}`)
export const cell = (value: string, column: string) => screen.getByTestId(`cell-${value}-${column}`)
export const toggle = (value: string) => screen.getByTestId(`toggle-${value}`)
export const queryToggle = (value: string) => screen.queryByTestId(`toggle-${value}`)
export const check = (value: string) => screen.getByTestId(`check-${value}`)
export const open = (value: string) => screen.getByTestId(`open-${value}`)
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
/** The `data-testid` of every row and cell with `tabindex="0"`. */
export const tabStops = () => Array.from(table().querySelectorAll('[tabindex="0"]')).map(testIdOf)
export const status = () => table().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')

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

/** A promise the test resolves or rejects, for `loadChildren`. */
export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
