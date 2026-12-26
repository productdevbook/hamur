import * as React from 'react'
import { GridList } from '@base-ui/react/grid-list'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export const NAMES: Record<string, string> = {
  report: 'Report.pdf',
  notes: 'Notes.txt',
  photo: 'Photo.png',
  budget: 'Budget.xlsx',
  slides: 'Slides.key',
  pine: 'Pine apple',
  pear: 'Pear',
}

export const DESCRIPTIONS: Record<string, string> = {
  report: '2 MB, edited today',
}

/** Report.pdf, Notes.txt, Photo.png, Budget.xlsx, Slides.key */
export const FILES = ['report', 'notes', 'photo', 'budget', 'slides'] as const

export const nameOf = (value: string) => NAMES[value] ?? `Item ${value}`

/** `count` rows `c0`, `c1`, … named "Item c0", "Item c1", … */
export const cells = (count: number) => Array.from({ length: count }, (_, index) => `c${index}`)

export interface RowOptions {
  /** Rows that get a Share and a More button after their text (every row with `true`). */
  controls?: boolean | readonly string[]
  description?: boolean
  indicator?: boolean
  handle?: boolean
  disabled?: readonly string[]
  itemProps?: Record<string, Record<string, any>>
  /** Rendered inside ItemContent before ItemText. */
  prefix?: Record<string, any>
  /** Rendered inside ItemContent after the buttons. */
  extra?: Record<string, any>
}

const hasControls = (options: RowOptions, value: string) =>
  options.controls === true || (Array.isArray(options.controls) && options.controls.includes(value))

/** An Item per value: one ItemContent holding the indicator, the text and the controls. */
export function renderRows(values: readonly string[], options: RowOptions = {}): any[] {
  return values.map((value) => (
    <GridList.Item
      key={value}
      value={value}
      disabled={options.disabled?.includes(value) ? true : undefined}
      data-testid={`row-${value}`}
      {...options.itemProps?.[value]}
    >
      <GridList.ItemContent data-testid={`content-${value}`}>
        {options.indicator ? (
          <GridList.ItemIndicator keepMounted data-testid={`indicator-${value}`} />
        ) : null}
        {options.handle ? <GridList.ItemHandle data-testid={`handle-${value}`} /> : null}
        {options.prefix?.[value]}
        <GridList.ItemText data-testid={`text-${value}`}>{nameOf(value)}</GridList.ItemText>
        {options.description && DESCRIPTIONS[value] ? (
          <GridList.ItemDescription data-testid={`description-${value}`}>
            {DESCRIPTIONS[value]}
          </GridList.ItemDescription>
        ) : null}
        {hasControls(options, value) ? (
          <button type="button" data-testid={`share-${value}`}>
            Share
          </button>
        ) : null}
        {hasControls(options, value) ? (
          <button type="button" data-testid={`more-${value}`}>
            More
          </button>
        ) : null}
        {options.extra?.[value]}
      </GridList.ItemContent>
    </GridList.Item>
  ))
}

/** The list between an optional Before button and an After button. */
export function Files(props: {
  rootProps?: Record<string, any>
  options?: RowOptions
  rows?: readonly string[]
  before?: boolean
  empty?: any
}) {
  const { rootProps = {}, options = {}, rows = FILES, before = false, empty } = props
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      <GridList.Root aria-label="Files" data-testid="grid" {...rootProps}>
        {renderRows(rows, options)}
        {empty}
      </GridList.Root>
      <button type="button">After</button>
    </div>
  )
}

/** Report.pdf and Notes.txt under "Documents", Photo.png and Slides.key under "Media". */
export function Grouped(props: { rootProps?: Record<string, any> }) {
  return (
    <GridList.Root aria-label="Files" data-testid="grid" {...props.rootProps}>
      <GridList.Group data-testid="group-documents">
        <GridList.GroupLabel data-testid="label-documents">Documents</GridList.GroupLabel>
        {renderRows(['report', 'notes'])}
      </GridList.Group>
      <GridList.Group data-testid="group-media">
        <GridList.GroupLabel data-testid="label-media">Media</GridList.GroupLabel>
        {renderRows(['photo', 'slides'])}
      </GridList.Group>
    </GridList.Root>
  )
}

export interface MoveDetails {
  items: string[]
  target: string
  position: 'before' | 'after'
}

/** The rows after the app applies a move it was told about. */
export function applyMove(rows: readonly string[], details: MoveDetails): string[] {
  const moved = rows.filter((value) => details.items.includes(value))
  const rest = rows.filter((value) => !details.items.includes(value))
  const at = rest.indexOf(details.target) + (details.position === 'after' ? 1 : 0)
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)]
}

/** A list whose app reorders its rows on `onItemMove`. */
export function Reorderable(props: {
  rootProps?: Record<string, any>
  onItemMove?: (...args: any[]) => void
}) {
  const [rows, setRows] = React.useState<string[]>([...FILES])
  return (
    <GridList.Root
      aria-label="Files"
      data-testid="grid"
      allowMove
      onItemMove={(details: MoveDetails, eventDetails: unknown) => {
        props.onItemMove?.(details, eventDetails)
        setRows((previous: string[]) => applyMove(previous, details))
      }}
      {...props.rootProps}
    >
      {renderRows(rows)}
    </GridList.Root>
  )
}

/** 100 values `r0` … `r99`, labelled `a0`, `b1`, … `z25`, `a26`, … */
export const MANY = Array.from({ length: 100 }, (_, index) => `r${index}`)
export const labelOf = (value: string) => {
  const index = Number(value.slice(1))
  return `${String.fromCharCode(97 + (index % 26))}${index}`
}
export const WINDOW = 8
const windowFor = (index: number) => Math.min(Math.max(index - 3, 0), MANY.length - WINDOW)

/** 100 rows of which `WINDOW` are mounted; the window follows `onItemHighlighted`. */
export function Windowed(props: {
  first?: number
  onHighlighted?: (item: unknown, details: { index: number }) => void
  rootProps?: Record<string, any>
}) {
  const { first = 0, onHighlighted, rootProps = {} } = props
  const [requested, setRequested] = React.useState<number | null>(null)
  const start = requested ?? first
  const data: typeof MANY = rootProps.items ?? MANY
  return (
    <GridList.Root
      aria-label="Rows"
      data-testid="grid"
      items={MANY}
      virtualized
      itemToStringLabel={labelOf}
      onItemHighlighted={(value: unknown, details: { index: number }) => {
        onHighlighted?.(value, details)
        setRequested(windowFor(details.index))
      }}
      {...rootProps}
    >
      {data.slice(start, start + WINDOW).map((value, offset) => (
        <GridList.Item
          key={value}
          value={value}
          index={start + offset}
          data-testid={`row-${value}`}
        >
          <GridList.ItemContent>
            <GridList.ItemText>{labelOf(value)}</GridList.ItemText>
          </GridList.ItemContent>
        </GridList.Item>
      ))}
    </GridList.Root>
  )
}

export const grid = () => screen.getByTestId('grid')
export const row = (value: string) => screen.getByTestId(`row-${value}`)
export const queryRow = (value: string) => screen.queryByTestId(`row-${value}`)
export const content = (value: string) => screen.getByTestId(`content-${value}`)
export const text = (value: string) => screen.getByTestId(`text-${value}`)
export const share = (value: string) => screen.getByTestId(`share-${value}`)
export const more = (value: string) => screen.getByTestId(`more-${value}`)
export const indicator = (value: string) => screen.getByTestId(`indicator-${value}`)
export const handle = (value: string) => screen.getByTestId(`handle-${value}`)
export const button = (name: string) => screen.getByRole('button', { name })
export const valueOf = (element: Element) =>
  element.getAttribute('data-testid')!.replace(/^row-/, '')
export const rows = () => screen.queryAllByRole('row').map(valueOf)
export const withAttribute = (name: string, expected: string) =>
  screen
    .queryAllByRole('row')
    .filter((element) => element.getAttribute(name) === expected)
    .map(valueOf)
export const selected = () => withAttribute('aria-selected', 'true')
export const sorted = (values: readonly string[]) => values.toSorted()
export const status = () => grid().nextElementSibling as HTMLElement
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

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}

function dragEventOf(type: string, dataTransfer: DataTransfer, x: number, y: number) {
  return new DragEvent(type, {
    bubbles: true,
    cancelable: true,
    dataTransfer,
    clientX: x,
    clientY: y,
  })
}

export type Half = 'start' | 'end'

/** A point near the start or the end half of `target` along the block (`y`) or inline (`x`) axis. */
function pointIn(target: Element, where: Half, axis: 'x' | 'y') {
  const rect = target.getBoundingClientRect()
  if (axis === 'y') {
    return {
      x: rect.left + rect.width / 2,
      y: where === 'start' ? rect.top + rect.height * 0.1 : rect.bottom - rect.height * 0.1,
    }
  }
  return {
    x: where === 'start' ? rect.left + rect.width * 0.1 : rect.right - rect.width * 0.1,
    y: rect.top + rect.height / 2,
  }
}

/** A native drag started on `source`. */
export async function startDrag(source: Element) {
  const dataTransfer = new DataTransfer()
  const rect = source.getBoundingClientRect()
  await fireEvent(
    source,
    dragEventOf('dragstart', dataTransfer, rect.left + 4, rect.top + rect.height / 2),
  )
  return dataTransfer
}

/** The drag entering and moving over one half of `target`. */
export async function dragOver(
  target: Element,
  where: Half,
  dataTransfer: DataTransfer,
  axis: 'x' | 'y' = 'y',
) {
  const { x, y } = pointIn(target, where, axis)
  await fireEvent(target, dragEventOf('dragenter', dataTransfer, x, y))
  await fireEvent(target, dragEventOf('dragover', dataTransfer, x, y))
}

/** A whole drag of `source` dropped on one half of `target`. */
export async function dragRow(
  source: Element,
  target: Element,
  where: Half,
  axis: 'x' | 'y' = 'y',
) {
  const dataTransfer = await startDrag(source)
  await dragOver(target, where, dataTransfer, axis)
  const { x, y } = pointIn(target, where, axis)
  await fireEvent(target, dragEventOf('drop', dataTransfer, x, y))
  await fireEvent(source, dragEventOf('dragend', dataTransfer, x, y))
}
