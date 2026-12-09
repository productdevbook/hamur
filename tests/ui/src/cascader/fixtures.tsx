import * as React from 'react'
import { Cascader } from '@base-ui/react/cascader'
import { Field } from '@base-ui/react/field'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Cascader suite. Upstream has no cascader: decision 52
 * (`docs/design/log/cascader.md`) is the spec.
 *
 * The location data, three levels deep:
 *
 * Asia
 *   Japan: Tokyo, Osaka, Kyoto
 *   Korea: Seoul, Busan
 * Europe
 *   France: Paris, Lyon
 *   Germany: Berlin
 * Antarctica
 *
 * "Atlantis" has a label and is in no column (a value not in the data). Parts are found by
 * `data-testid`: `trigger`, `value`, `icon`, `clear`, `label`, `popup`, `input`, `columns` (the
 * tree), `column-root`, `column-<parent>` and `results`, `item-<value>`, `text-<value>`,
 * `indicator-<value>`, `item-icon-<value>`, `empty`, `filter-status`.
 */

export const NAMES: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  kyoto: 'Kyoto',
  korea: 'Korea',
  seoul: 'Seoul',
  busan: 'Busan',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  antarctica: 'Antarctica',
  atlantis: 'Atlantis',
}

export const CHILDREN: Record<string, readonly string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka', 'kyoto'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin'],
}

export const ROOTS = ['asia', 'europe', 'antarctica'] as const

export const DATA = {
  items: ROOTS,
  getItemChildren: (value: string) => CHILDREN[value],
  itemToStringLabel: (value: string) => NAMES[value] ?? value,
}

/** Twenty-five leaves under "Letters", for the page keys. */
export const LETTERS = Array.from({ length: 25 }, (_, index) => `letter-${index + 1}`)

export const LETTERS_DATA = {
  items: ['letters', 'other'],
  getItemChildren: (value: string) => (value === 'letters' ? LETTERS : undefined),
  itemToStringLabel: (value: string) =>
    value === 'letters' ? 'Letters' : value === 'other' ? 'Other' : `Item ${value.slice(7)}`,
}

/** A string item is its own key; an object item (`{ id }`) is keyed by its id. */
const keyOf = (value: any): string => (typeof value === 'string' ? value : String(value.id))

const columnTestId = (column: any) =>
  column.results ? 'results' : column.parent == null ? 'column-root' : `column-${column.parent}`

export interface LocationOptions {
  /** `cascader` (the default): a `Cascader.Label`; `field`: a Field.Root with a Field.Label; `none`. */
  label?: 'cascader' | 'field' | 'none'
  fieldProps?: Record<string, any>
  input?: boolean
  inputProps?: Record<string, any>
  clear?: boolean
  valueProps?: Record<string, any>
  columnsProps?: Record<string, any>
  positionerProps?: Record<string, any>
  popupProps?: Record<string, any>
  /** `ItemIndicator` with `keepMounted`. */
  keepIndicators?: boolean
  /** `Cascader.Status` with this text. */
  statusChildren?: any
  itemProps?: Record<string, Record<string, any>>
}

export function renderColumns(options: LocationOptions = {}) {
  return (column: any) => (
    <Cascader.Column key={columnTestId(column)} column={column} data-testid={columnTestId(column)}>
      {(value: any) => (
        <Cascader.Item
          key={keyOf(value)}
          value={value}
          data-testid={`item-${keyOf(value)}`}
          {...options.itemProps?.[keyOf(value)]}
        >
          <Cascader.ItemIndicator
            keepMounted={options.keepIndicators ? true : undefined}
            data-testid={`indicator-${keyOf(value)}`}
          />
          <Cascader.ItemText data-testid={`text-${keyOf(value)}`} />
          <Cascader.ItemIcon data-testid={`item-icon-${keyOf(value)}`} />
        </Cascader.Item>
      )}
    </Cascader.Column>
  )
}

/** The cascader in its popup, between a Before and an After button. */
export function Location(props: { rootProps?: Record<string, any>; options?: LocationOptions }) {
  const { rootProps = {}, options = {} } = props
  const label = options.label ?? 'cascader'
  const root = (
    <Cascader.Root {...DATA} {...rootProps}>
      {label === 'cascader' ? <Cascader.Label data-testid="label">Location</Cascader.Label> : null}
      <Cascader.Trigger data-testid="trigger">
        <Cascader.Value data-testid="value" placeholder="Choose a city" {...options.valueProps} />
        <Cascader.Icon data-testid="icon" />
      </Cascader.Trigger>
      {options.clear ? <Cascader.Clear data-testid="clear" /> : null}
      <Cascader.Portal>
        <Cascader.Positioner data-testid="positioner" {...options.positionerProps}>
          <Cascader.Popup data-testid="popup" {...options.popupProps}>
            {options.input ? <Cascader.Input data-testid="input" {...options.inputProps} /> : null}
            <Cascader.Columns data-testid="columns" {...options.columnsProps}>
              {renderColumns(options)}
            </Cascader.Columns>
            <Cascader.Empty data-testid="empty">No places</Cascader.Empty>
            {options.statusChildren === undefined ? null : (
              <Cascader.Status data-testid="filter-status">
                {options.statusChildren}
              </Cascader.Status>
            )}
          </Cascader.Popup>
        </Cascader.Positioner>
      </Cascader.Portal>
    </Cascader.Root>
  )
  return (
    <div data-testid="container">
      <button type="button">Before</button>
      {label === 'field' ? (
        <Field.Root data-testid="field" {...options.fieldProps}>
          <Field.Label data-testid="label">Location</Field.Label>
          {root}
        </Field.Root>
      ) : (
        root
      )}
      <button type="button">After</button>
    </div>
  )
}

/** The Location in a right-to-left Direction Provider. */
export function RtlLocation(props: { rootProps?: Record<string, any>; options?: LocationOptions }) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl">
        <Location {...props} />
      </div>
    </DirectionProvider>
  )
}

/** The column view without Trigger and Popup (decision 34), between Before and After. */
export function Inline(props: {
  rootProps?: Record<string, any>
  options?: LocationOptions & { named?: boolean }
}) {
  const { rootProps = {}, options = {} } = props
  const named = options.named ?? true
  return (
    <div data-testid="container">
      <button type="button">Before</button>
      <Cascader.Root {...DATA} {...rootProps}>
        {named ? <Cascader.Label data-testid="label">Location</Cascader.Label> : null}
        {options.input ? <Cascader.Input data-testid="input" {...options.inputProps} /> : null}
        <Cascader.Columns data-testid="columns" {...options.columnsProps}>
          {renderColumns(options)}
        </Cascader.Columns>
      </Cascader.Root>
      <button type="button">After</button>
    </div>
  )
}

/**
 * Every place but Antarctica is a parent whose children are not loaded (`null`) until
 * `loadChildren` returns them; `load` decides when and what, and the app keeps what it returned.
 */
export function LazyLocation(props: {
  load: (value: string, options: { signal: AbortSignal }) => Promise<string[]>
  rootProps?: Record<string, any>
  options?: LocationOptions
}) {
  const { load, rootProps = {}, options } = props
  const [loaded, setLoaded] = React.useState<Record<string, string[]>>({})
  const loadChildren = async (value: string, loadOptions: { signal: AbortSignal }) => {
    const children = await load(value, loadOptions)
    setLoaded((previous: Record<string, string[]>) => ({ ...previous, [value]: children }))
    return children
  }
  return (
    <Location
      options={options}
      rootProps={{
        getItemChildren: (value: string) =>
          loaded[value] ?? (value === 'antarctica' || !CHILDREN[value] ? undefined : null),
        loadChildren,
        ...rootProps,
      }}
    />
  )
}

export const ROWS = Array.from({ length: 200 }, (_, index) => `row-${index + 1}`)
export const WINDOW = 8
const windowFor = (index: number) => Math.min(Math.max(index - 3, 0), ROWS.length - WINDOW)

/**
 * "Big" holds 200 leaves of which `WINDOW` are mounted; the window follows `onItemHighlighted`
 * for level 2. `onHighlighted` also receives whether the target was mounted when it was called.
 */
export function Windowed(props: {
  onHighlighted?: (value: unknown, details: any, mounted: boolean) => void
  rootProps?: Record<string, any>
}) {
  const { onHighlighted, rootProps = {} } = props
  const [start, setStart] = React.useState(0)
  return (
    <div>
      <Cascader.Root
        items={['big', 'small']}
        getItemChildren={(value: string) =>
          value === 'big' ? ROWS : value === 'small' ? ['tiny'] : undefined
        }
        itemToStringLabel={(value: string) =>
          value === 'big' ? 'Big' : value === 'small' ? 'Small' : `Row ${value.slice(4)}`
        }
        virtualized
        onItemHighlighted={(value: unknown, details: any) => {
          const mounted = document.querySelector(`[data-testid="item-${String(value)}"]`) !== null
          onHighlighted?.(value, details, mounted)
          if (details.level === 2) {
            setStart(windowFor(details.index))
          }
        }}
        {...rootProps}
      >
        <Cascader.Trigger data-testid="trigger">
          <Cascader.Value data-testid="value" placeholder="Pick a row" />
        </Cascader.Trigger>
        <Cascader.Portal>
          <Cascader.Positioner>
            <Cascader.Popup data-testid="popup">
              <Cascader.Columns aria-label="Rows" data-testid="columns">
                {(column: any) => (
                  <Cascader.Column
                    key={column.level}
                    column={column}
                    data-testid={columnTestId(column)}
                  >
                    {(column.level === 2
                      ? column.items.slice(start, start + WINDOW)
                      : column.items
                    ).map((value: string, offset: number) => (
                      <Cascader.Item
                        key={value}
                        value={value}
                        index={column.level === 2 ? start + offset : offset}
                        data-testid={`item-${value}`}
                      >
                        <Cascader.ItemText />
                      </Cascader.Item>
                    ))}
                  </Cascader.Column>
                )}
              </Cascader.Columns>
            </Cascader.Popup>
          </Cascader.Positioner>
        </Cascader.Portal>
      </Cascader.Root>
    </div>
  )
}

export const trigger = () => screen.getByTestId('trigger')
export const valueText = () => screen.getByTestId('value').textContent
export const input = () => screen.getByTestId('input') as HTMLInputElement
export const tree = () => screen.getByRole('tree')
export const queryTree = () => screen.queryByRole('tree')
export const item = (value: string) => screen.getByTestId(`item-${value}`)
export const queryItem = (value: string) => screen.queryByTestId(`item-${value}`)
export const column = (parent: string) => screen.getByTestId(`column-${parent}`)
export const queryColumn = (parent: string) => screen.queryByTestId(`column-${parent}`)
export const indicator = (value: string) => screen.getByTestId(`indicator-${value}`)
export const queryIndicator = (value: string) => screen.queryByTestId(`indicator-${value}`)
export const itemIcon = (value: string) => screen.getByTestId(`item-icon-${value}`)
export const queryItemIcon = (value: string) => screen.queryByTestId(`item-icon-${value}`)
export const button = (name: string) => screen.getByRole('button', { name })
export const valueOf = (element: Element | null) =>
  element?.getAttribute('data-testid')?.replace(/^item-/, '') ?? null

/** The test ids of the columns in the tree, in order. */
export const shownColumns = () =>
  Array.from(tree().children).map((element) => element.getAttribute('data-testid'))

/** The values of the items in a column, in order. */
export const itemsOf = (element: HTMLElement) =>
  Array.from(element.querySelectorAll('[role="treeitem"]')).map(valueOf)

/** The highlighted item: the one with `data-highlighted`. */
export const highlighted = () =>
  valueOf(document.querySelector('[role="treeitem"][data-highlighted]'))

/** The item named by the Input's `aria-activedescendant`. */
export const activeDescendant = () =>
  valueOf(document.getElementById(input().getAttribute('aria-activedescendant') ?? ''))

export const withAttribute = (name: string, expected: string) =>
  screen
    .queryAllByRole('treeitem')
    .filter((element) => element.getAttribute(name) === expected)
    .map(valueOf)

export const status = () => tree().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')

export const entries = (form: HTMLFormElement) => Array.from(new FormData(form).entries())

export const sorted = (values: readonly unknown[]) => [...values].sort()

/** Opens the popup with a press on the Trigger and waits for the tree. */
export async function openPopup(user: any) {
  await user.click(trigger())
  return screen.findByRole('tree')
}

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

export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}
