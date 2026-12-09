import * as React from 'react'
import * as OverflowListModule from '@base-ui/react/overflow-list'
import * as ToolbarModule from '@base-ui/react/toolbar'
import * as TabsModule from '@base-ui/react/tabs'
import * as MenuModule from '@base-ui/react/menu'
import * as BreadcrumbModule from '@base-ui/react/breadcrumb'
import * as CspModule from '@base-ui/react/csp-provider'
import { afterEach, beforeEach, vi } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { frames, perform, settle } from '../neutral/timing'

export { frames, perform, settle }
export { tick, useWarningClock } from '../neutral/timing'

/**
 * Shared by the Overflow List suite. Upstream has no overflow list: decision 76
 * (`docs/design/log/overflow-list.md`: the 56 rows, the API and the neutral suite plan) is the
 * spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `OverflowList`, and the suite skips (`ported`) instead of failing to link. The
 * compositions read Toolbar, Tabs, Menu and Breadcrumb the same way.
 *
 * Geometry. `Row` is a flex Root (`display: flex`, a 4 px gap, `overflow: hidden`) of `width` px
 * (or `height` px when vertical) holding Items of 50 px on the axis (`flex: none`, 24 px across)
 * and an Indicator whose trigger is 30 px. Five Items take 5 * 50 + 4 * 4 = 266 px; with the
 * Indicator's 30 px and one more 4 px gap, `k` Items take `k * 54 + 30` px, so 245 px shows three
 * Items (A, B and C), 246 px four. `GEOMETRY` has the numbers the suite repeats.
 *
 * Test ids: `before`, `after`, `root`, `item-<id>`, `button-<id>` (the button inside the Item),
 * `indicator`, `trigger`, `hidden-list` (the app's list of `HiddenItems`) and its `entry-<index>`.
 */
export const OverflowList = (OverflowListModule as Record<string, any>).OverflowList
export const ported = OverflowList != null

const named = (module: object, name: string) => (module as Record<string, any>)[name]
export const Toolbar = named(ToolbarModule, 'Toolbar')
export const Tabs = named(TabsModule, 'Tabs')
export const Menu = named(MenuModule, 'Menu')
export const Breadcrumb = named(BreadcrumbModule, 'Breadcrumb')
export const CSPProvider = named(CspModule, 'CSPProvider')

export const composes = ported && Boolean(Toolbar && Tabs && Menu && Breadcrumb)

export const GEOMETRY = {
  item: 50,
  gap: 4,
  indicator: 30,
  cross: 24,
  /** The width of five Items and their gaps. */
  total: 266,
  /** The widest Root that shows three of five Items. */
  three: 245,
}

export interface ItemSpec {
  /** The Item's `value`; also its id in test ids unless `id` is given. */
  value?: string
  id?: string
  /** Its size on the axis in px (50 by default). */
  size?: number
  pinned?: boolean
  priority?: number
  style?: Record<string, any>
  props?: Record<string, any>
  /** The size of the button inside the Item on the axis, when it must not follow the Item's. */
  inner?: number
}

export const ids = (count: number) =>
  Array.from({ length: count }, (_, index) => String.fromCharCode(65 + index))

export const spec = (count: number, overrides: Record<string, Partial<ItemSpec>> = {}) =>
  ids(count).map((value): ItemSpec => ({ value, ...overrides[value] }))

export interface RowProps {
  items?: ItemSpec[]
  /** The Root's `width` in px (1000 when neither `width` nor `height` is given). */
  width?: number | null
  height?: number
  /** The gap in px; `null` leaves it `normal`. */
  gap?: number | null
  /** The trigger's size on the axis, by the hidden count. */
  indicatorSize?: number | ((count: number) => number)
  indicator?: boolean
  /** A button as the trigger (a span without it). */
  focusable?: boolean
  /** The trigger toggles `aria-expanded` when clicked. */
  expandable?: boolean
  rootProps?: Record<string, any>
  rootStyle?: Record<string, any>
  wrapperStyle?: Record<string, any>
  indicatorProps?: Record<string, any>
  indicatorStyle?: Record<string, any>
  itemProps?: Record<string, any>
  /** Buttons before and after the Root. */
  around?: boolean
  /** The app's list of `HiddenItems`. */
  list?: boolean
  dir?: 'ltr' | 'rtl'
}

function Trigger(props: {
  state: { hiddenCount: number; label: string }
  length: number
  vertical: boolean
  focusable: boolean
  expandable: boolean
}) {
  const { state, length, vertical, focusable, expandable } = props
  const [expanded, setExpanded] = React.useState(false)
  const style = {
    display: 'block',
    boxSizing: 'border-box',
    padding: 0,
    width: vertical ? `${GEOMETRY.cross}px` : `${length}px`,
    height: vertical ? `${length}px` : `${GEOMETRY.cross}px`,
  }
  return focusable ? (
    <button
      type="button"
      data-testid="trigger"
      aria-label={state.label}
      aria-expanded={expandable ? String(expanded) : undefined}
      onClick={expandable ? () => setExpanded((current: boolean) => !current) : undefined}
      style={style}
    >
      {`+${state.hiddenCount}`}
    </button>
  ) : (
    <span data-testid="trigger" style={style}>
      {`+${state.hiddenCount}`}
    </span>
  )
}

export const itemStyle = (size: number, vertical: boolean) => ({
  flex: 'none',
  boxSizing: 'border-box',
  width: vertical ? `${GEOMETRY.cross}px` : `${size}px`,
  height: vertical ? `${size}px` : `${GEOMETRY.cross}px`,
})

function RowItem(props: { item: ItemSpec; vertical: boolean; itemProps: Record<string, any> }) {
  const { item, vertical, itemProps } = props
  const id = item.id ?? item.value
  const size = item.size ?? GEOMETRY.item
  const inner = item.inner ?? size
  return (
    <OverflowList.Item
      value={item.value}
      pinned={item.pinned}
      priority={item.priority}
      data-testid={`item-${id}`}
      style={{ ...itemStyle(size, vertical), ...item.style }}
      {...itemProps}
      {...item.props}
    >
      <button
        type="button"
        data-testid={`button-${id}`}
        style={{
          display: 'block',
          boxSizing: 'border-box',
          padding: 0,
          width: vertical ? `${GEOMETRY.cross}px` : `${inner}px`,
          height: vertical ? `${inner}px` : `${GEOMETRY.cross}px`,
        }}
      >
        {id}
      </button>
    </OverflowList.Item>
  )
}

/**
 * `Row`: a Root of Items and one Indicator, with the app's list of the hidden Items after them
 * (`display: none`, so it takes no space). The trigger is a button named by the Indicator's label,
 * with the hidden count as its text.
 */
export function Row(props: RowProps) {
  const {
    items = spec(5),
    gap = GEOMETRY.gap,
    indicatorSize = GEOMETRY.indicator,
    indicator = true,
    focusable = true,
    expandable = false,
    rootProps = {},
    rootStyle = {},
    wrapperStyle,
    indicatorProps = {},
    indicatorStyle = {},
    itemProps = {},
    around = false,
    list = true,
    dir,
  } = props
  const vertical = rootProps.orientation === 'vertical'
  const width = props.width === undefined && props.height === undefined ? 1000 : props.width
  const length = (count: number) =>
    typeof indicatorSize === 'function' ? indicatorSize(count) : indicatorSize

  return (
    <div dir={dir} style={wrapperStyle}>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <OverflowList.Root
        data-testid="root"
        {...rootProps}
        style={{
          display: 'flex',
          flexDirection: vertical ? 'column' : 'row',
          ...(gap === null ? {} : { columnGap: `${gap}px`, rowGap: `${gap}px` }),
          ...(width == null ? {} : { width: `${width}px` }),
          ...(props.height === undefined ? {} : { height: `${props.height}px` }),
          overflow: 'hidden',
          ...rootStyle,
        }}
      >
        {items.map((item) => (
          <RowItem
            key={item.id ?? item.value}
            item={item}
            vertical={vertical}
            itemProps={itemProps}
          />
        ))}
        {indicator ? (
          <OverflowList.Indicator
            data-testid="indicator"
            {...indicatorProps}
            style={{ flex: 'none', ...indicatorStyle }}
          >
            {(state: { hiddenCount: number; label: string }) => (
              <Trigger
                state={state}
                length={length(state.hiddenCount)}
                vertical={vertical}
                focusable={focusable}
                expandable={expandable}
              />
            )}
          </OverflowList.Indicator>
        ) : null}
        {list ? (
          <ul data-testid="hidden-list" style={{ display: 'none' }}>
            <OverflowList.HiddenItems>
              {(entry: { value: string | undefined; index: number }) => (
                <li
                  key={entry.index}
                  data-testid={`entry-${entry.index}`}
                  data-value={entry.value}
                  data-index={String(entry.index)}
                >
                  {entry.value}
                </li>
              )}
            </OverflowList.HiddenItems>
          </ul>
        ) : null}
      </OverflowList.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

const nestedPart = (name: string) => (
  <OverflowList.Item key={name} value={name} data-testid={`item-${name}`}>
    {name}
  </OverflowList.Item>
)

const nestedList = (prefix: string) => (
  <ul data-testid={`${prefix}-list`}>
    <OverflowList.HiddenItems>
      {(entry: { value: string | undefined }) => (
        <li key={entry.value} data-testid={`${prefix}-entry`}>
          {entry.value}
        </li>
      )}
    </OverflowList.HiddenItems>
  </ul>
)

/** `Nested`: an outer Root of three Items, the first holding an inner Root of three Items. */
export function Nested(props: { outerCap?: number; innerCap?: number }) {
  const { outerCap, innerCap } = props
  return (
    <OverflowList.Root
      data-testid="outer"
      maxVisibleItems={outerCap}
      style={{ display: 'flex', width: '1000px' }}
    >
      <OverflowList.Item value="O1" data-testid="item-O1" style={{ flex: 'none' }}>
        <OverflowList.Root
          data-testid="inner"
          maxVisibleItems={innerCap}
          style={{ display: 'flex', width: '300px' }}
        >
          {['I1', 'I2', 'I3'].map(nestedPart)}
          <OverflowList.Indicator data-testid="inner-indicator">{() => '+'}</OverflowList.Indicator>
          {nestedList('inner')}
        </OverflowList.Root>
      </OverflowList.Item>
      {['O2', 'O3'].map(nestedPart)}
      <OverflowList.Indicator data-testid="outer-indicator">{() => '+'}</OverflowList.Indicator>
      {nestedList('outer')}
    </OverflowList.Root>
  )
}

/** `Provided`: a Row under a CSP provider, rendered into a list. */
export function Provided(props: RowProps & { nonce: string }) {
  const { nonce, ...row } = props
  return (
    <CSPProvider nonce={nonce}>
      <Row {...row} />
    </CSPProvider>
  )
}

// ---------------------------------------------------------------------------------------------
// Compositions.

const TOOLBAR_IDS = ids(5)

function HiddenMenu(props: {
  item: (entry: { value: string | undefined; index: number }) => any
  group?: { value: string; onValueChange: (value: string) => void }
}) {
  const { item, group } = props
  const entries = <OverflowList.HiddenItems>{item}</OverflowList.HiddenItems>
  return (
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup data-testid="menu">
          {group ? (
            <Menu.RadioGroup value={group.value} onValueChange={group.onValueChange}>
              {entries}
            </Menu.RadioGroup>
          ) : (
            entries
          )}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  )
}

const axisStyle = (width: number) => ({
  display: 'flex',
  columnGap: `${GEOMETRY.gap}px`,
  width: `${width}px`,
  overflow: 'hidden',
})

/**
 * `OverflowToolbar`: `Toolbar.Root` rendering the Overflow List Root, Items rendering
 * `Toolbar.Button`, and a trigger that is a `Toolbar.Button` rendering `Menu.Trigger`.
 */
export function OverflowToolbar(props: { width?: number; collapseFrom?: 'start' | 'end' }) {
  const { width = 1000, collapseFrom = 'end' } = props
  return (
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <Toolbar.Root
        aria-label="Formatting"
        data-testid="root"
        style={axisStyle(width)}
        render={<OverflowList.Root collapseFrom={collapseFrom} />}
      >
        {TOOLBAR_IDS.map((id) => (
          <OverflowList.Item
            key={id}
            value={id}
            data-testid={`item-${id}`}
            style={itemStyle(GEOMETRY.item, false)}
            render={<Toolbar.Button />}
          >
            {id}
          </OverflowList.Item>
        ))}
        <OverflowList.Indicator data-testid="indicator" style={{ flex: 'none' }}>
          {(state: { hiddenCount: number; label: string }) => (
            <Menu.Root>
              <Toolbar.Button
                data-testid="trigger"
                aria-label={state.label}
                style={{ width: `${GEOMETRY.indicator}px`, height: `${GEOMETRY.cross}px` }}
                render={<Menu.Trigger />}
              >
                {`+${state.hiddenCount}`}
              </Toolbar.Button>
              <HiddenMenu
                item={(entry) => (
                  <Menu.Item key={entry.value} data-testid={`menu-${entry.value}`}>
                    {entry.value}
                  </Menu.Item>
                )}
              />
            </Menu.Root>
          )}
        </OverflowList.Indicator>
      </Toolbar.Root>
      <button type="button" data-testid="after">
        after
      </button>
    </div>
  )
}

/**
 * `OverflowTabs`: `Tabs.List` rendering the Overflow List Root, Items rendering `Tabs.Tab` (the
 * selected one `pinned` unless `pin` is off), and a menu of the hidden tabs bound to the value.
 */
export function OverflowTabs(props: {
  width?: number
  collapseFrom?: 'start' | 'end'
  pin?: boolean
  defaultValue?: string
}) {
  const { width = 1000, collapseFrom = 'end', pin = true, defaultValue = 'A' } = props
  const [value, setValue] = React.useState(defaultValue)
  return (
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <Tabs.Root value={value} onValueChange={setValue}>
        <Tabs.List
          aria-label="Sections"
          data-testid="root"
          style={axisStyle(width)}
          render={<OverflowList.Root collapseFrom={collapseFrom} />}
        >
          {TOOLBAR_IDS.map((id) => (
            <OverflowList.Item
              key={id}
              value={id}
              pinned={pin && value === id}
              data-testid={`item-${id}`}
              style={itemStyle(GEOMETRY.item, false)}
              render={<Tabs.Tab value={id} />}
            >
              {id}
            </OverflowList.Item>
          ))}
          <OverflowList.Indicator data-testid="indicator" style={{ flex: 'none' }}>
            {(state: { hiddenCount: number; label: string }) => (
              <Menu.Root>
                <Menu.Trigger
                  data-testid="trigger"
                  aria-label={state.label}
                  style={{ width: `${GEOMETRY.indicator}px`, height: `${GEOMETRY.cross}px` }}
                >
                  {`+${state.hiddenCount}`}
                </Menu.Trigger>
                <HiddenMenu
                  group={{ value, onValueChange: setValue }}
                  item={(entry) => (
                    <Menu.RadioItem
                      key={entry.value}
                      value={entry.value}
                      data-testid={`menu-${entry.value}`}
                    >
                      {entry.value}
                    </Menu.RadioItem>
                  )}
                />
              </Menu.Root>
            )}
          </OverflowList.Indicator>
        </Tabs.List>
      </Tabs.Root>
      <button type="button" data-testid="after">
        after
      </button>
    </div>
  )
}

const LEVELS = ['Home', 'Docs', 'Lib', 'UI', 'Tabs', 'Page']

/**
 * `OverflowBreadcrumb`: `Breadcrumb.List` rendering the Overflow List Root collapsing from the
 * start, the first Item and the `Page` pinned, the Indicator (an Ellipsis in a Menu) after the
 * first Item. Items are 70 px, so a Root of 252 px shows Home, Tabs and the page.
 */
export function OverflowBreadcrumb(props: { width?: number }) {
  const { width = 1000 } = props
  const last = LEVELS.length - 1
  const itemWidth = { width: '70px', height: `${GEOMETRY.cross}px`, flex: 'none' }
  const indicator = (
    <OverflowList.Indicator
      key="indicator"
      data-testid="indicator"
      style={{ ...itemWidth, width: `${GEOMETRY.indicator}px` }}
      render={<Breadcrumb.Item />}
    >
      {(state: { hiddenCount: number; label: string }) => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger" aria-label={state.label}>
            <Breadcrumb.Ellipsis />
          </Menu.Trigger>
          <HiddenMenu
            item={(entry) => (
              <Menu.LinkItem
                key={entry.value}
                href={`/${entry.value}`}
                data-testid={`menu-${entry.value}`}
              >
                {entry.value}
              </Menu.LinkItem>
            )}
          />
        </Menu.Root>
      )}
    </OverflowList.Indicator>
  )
  const parts: any[] = []
  LEVELS.forEach((level, index) => {
    parts.push(
      <OverflowList.Item
        key={level}
        value={level}
        pinned={index === 0 || index === last}
        data-testid={`item-${level}`}
        style={itemWidth}
        render={<Breadcrumb.Item />}
      >
        {index > 0 ? <Breadcrumb.Separator render={<span />} /> : null}
        {index === last ? (
          <Breadcrumb.Page>{level}</Breadcrumb.Page>
        ) : (
          <Breadcrumb.Link href={`/${level}`}>{level}</Breadcrumb.Link>
        )}
      </OverflowList.Item>,
    )
    if (index === 0) {
      parts.push(indicator)
    }
  })
  return (
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <Breadcrumb.Root>
        <Breadcrumb.List
          data-testid="root"
          style={axisStyle(width)}
          render={<OverflowList.Root collapseFrom="start" />}
        >
          {parts}
        </Breadcrumb.List>
      </Breadcrumb.Root>
      <button type="button" data-testid="after">
        after
      </button>
    </div>
  )
}

/** `PlainToolbar` and `PlainTabs`: a composite of three Items with no Overflow List. */
export function PlainToolbar() {
  return (
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <Toolbar.Root aria-label="Plain" data-testid="root">
        {['A', 'B', 'C'].map((id) => (
          <Toolbar.Button key={id} data-testid={`item-${id}`}>
            {id}
          </Toolbar.Button>
        ))}
      </Toolbar.Root>
      <button type="button" data-testid="after">
        after
      </button>
    </div>
  )
}

export function PlainTabs() {
  return (
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <Tabs.Root defaultValue="A">
        <Tabs.List aria-label="Plain" data-testid="root">
          {['A', 'B', 'C'].map((id) => (
            <Tabs.Tab key={id} value={id} data-testid={`item-${id}`}>
              {id}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.Root>
      <button type="button" data-testid="after">
        after
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Readers.

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryByTestId = (id: string) => screen.queryByTestId(id)
export const root = () => byTestId('root')
export const indicator = () => byTestId('indicator')
export const trigger = () => byTestId('trigger')
export const before = () => byTestId('before')
export const after = () => byTestId('after')
export const item = (id: string) => byTestId(`item-${id}`)
export const button = (id: string) => byTestId(`button-${id}`)

const idOf = (element: Element) => (element.getAttribute('data-testid') ?? '').slice(5)

/** The Items directly in the Root (not the ones of a nested Root), in DOM order. */
export const allItems = (container: Element = root()) =>
  Array.from(container.querySelectorAll<HTMLElement>(':scope > [data-testid^="item-"]'))

export const hiddenIds = (container?: Element) =>
  allItems(container)
    .filter((element) => element.hasAttribute('hidden'))
    .map(idOf)

export const shownIds = (container?: Element) =>
  allItems(container)
    .filter((element) => !element.hasAttribute('hidden'))
    .map(idOf)

export const triggerText = () => trigger().textContent

/** What the app's list of `HiddenItems` rendered: `{ value, index }` per entry, in DOM order. */
export const entries = () =>
  Array.from(byTestId('hidden-list').children).map((entry) => ({
    value: entry.getAttribute('data-value') ?? undefined,
    index: Number(entry.getAttribute('data-index')),
  }))

export const hiddenEntries = (...pairs: Array<[string, number]>) =>
  pairs.map(([value, index]) => ({ value, index }))

/** Whether the Root's content overflows it on the horizontal axis. */
export const overflows = () => root().scrollWidth > root().clientWidth

export const activeId = () => document.activeElement?.getAttribute('data-testid') ?? null

export const activeElement = () => document.activeElement as HTMLElement | null

/** The elements of the Root that are tab stops and rendered (`tabindex="0"`, no `hidden` ancestor). */
export const tabStops = () =>
  Array.from(root().querySelectorAll<HTMLElement>('[tabindex="0"]'))
    .filter((element) => !element.closest('[hidden]'))
    .map((element) => element.getAttribute('data-testid'))

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A Root of `px` px, from outside the component: the way a container resize reaches it. */
export async function resize(px: number) {
  await perform(() => {
    root().style.width = `${px}px`
  })
  await layout()
}

/** Lets the observers, the passes and the renderer's flush finish. */
export async function layout() {
  await settle()
  await frames(3)
  await settle()
}

/** What a frame shows: the hidden Items and the trigger's text. */
export const snapshot = () => ({
  hidden: hiddenIds(),
  count: queryByTestId('trigger')?.textContent ?? null,
})

/**
 * Runs `change` at the start of a frame, before that frame's observers, then reads `snapshot` at
 * the start of each of the next `count` frames: the first read is what that frame painted.
 */
export async function recordFrames(change: () => void, count = 4) {
  const seen: Array<ReturnType<typeof snapshot>> = []
  const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = scope.IS_REACT_ACT_ENVIRONMENT
  scope.IS_REACT_ACT_ENVIRONMENT = false
  try {
    return await new Promise<typeof seen>((resolve) => {
      requestAnimationFrame(() => {
        change()
        let left = count
        const record = () => {
          seen.push(snapshot())
          left -= 1
          if (left === 0) {
            resolve(seen)
          } else {
            requestAnimationFrame(record)
          }
        }
        requestAnimationFrame(record)
      })
    })
  } finally {
    scope.IS_REACT_ACT_ENVIRONMENT = previous
  }
}

/** Records the `relatedTarget` of every `focusout` on `element`. */
export function watchFocusOut(element: HTMLElement) {
  const related: Array<EventTarget | null> = []
  const listener = (event: FocusEvent) => {
    related.push(event.relatedTarget)
  }
  element.addEventListener('focusout', listener)
  return {
    related,
    stop() {
      element.removeEventListener('focusout', listener)
    },
  }
}

/** Runs the scripts a server render left in `container`, as a browser parsing the page would. */
export function runScripts(container: ParentNode) {
  container.querySelectorAll('script').forEach((script) => {
    const executed = document.createElement('script')
    for (const { name, value } of Array.from(script.attributes)) {
      executed.setAttribute(name, value)
    }
    executed.textContent = script.textContent
    script.replaceWith(executed)
  })
}

// ---------------------------------------------------------------------------------------------
// Observers.

interface ObserverRecord {
  callback: ResizeObserverCallback
  observed: Map<Element, ResizeObserverOptions | undefined>
  disconnected: boolean
}

/** Replaces `ResizeObserver` (jsdom has none) by a recorder that never calls back. */
export function useResizeObserverRecorder() {
  const records: ObserverRecord[] = []
  beforeEach(() => {
    records.length = 0
    class Recorder {
      readonly record: ObserverRecord

      constructor(callback: ResizeObserverCallback) {
        this.record = { callback, observed: new Map(), disconnected: false }
        records.push(this.record)
      }

      observe(element: Element, options?: ResizeObserverOptions) {
        this.record.observed.set(element, options)
      }

      unobserve(element: Element) {
        this.record.observed.delete(element)
      }

      disconnect() {
        this.record.disconnected = true
        this.record.observed.clear()
      }
    }
    vi.stubGlobal('ResizeObserver', Recorder)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  return {
    records,
    live: () => records.filter((record) => !record.disconnected && record.observed.size > 0),
    watching: (element: Element) => records.some((record) => record.observed.has(element)),
    optionsOf: (element: Element) =>
      records.find((record) => record.observed.has(element))?.observed.get(element),
  }
}
