import * as React from 'react'
import * as JsonTreeViewModule from '@base-ui/react/json-tree-view'
import { Clipboard } from '@base-ui/react/clipboard'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { afterAll, beforeAll, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { cssVariable } from '../neutral/timing'

export { reasons, useWarningClock, values } from '../neutral/timing'
export { cssVariable }

/**
 * Shared by the JSON Tree View suite. Upstream has no JSON viewer: decision 73
 * (`docs/design/log/json-tree-view.md`: the rows, the API and the neutral suite plan) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `JsonTreeView`, and the suite skips (`ported`) instead of failing to link. The
 * three helpers (`getJsonTreeViewContainerIds`, `getJsonTreeViewCopyText`,
 * `formatJsonTreeViewPath`) are read from the same module.
 *
 * Test ids, each followed by the fixture's `suffix`: `root`, `item-<id>`, `content-<id>`,
 * `toggle-<id>`, `key-<id>`, `value-<id>`, `count-<id>`, `group-<id>`, where `<id>` is the
 * node's JSON Pointer (`""` for the root value, `/a~1b`, `/tags/0`, `/~r0-99`). The status region
 * is the Root's next sibling, the hidden descriptions its sibling after that.
 */
const Namespace = JsonTreeViewModule as Record<string, any>
export const JsonTreeView = Namespace.JsonTreeView
export const ported = JsonTreeView != null
export const getJsonTreeViewContainerIds = Namespace.getJsonTreeViewContainerIds as (
  value: unknown,
  options?: { depth?: number; rangeThreshold?: number; sortKeys?: unknown },
) => string[]
export const getJsonTreeViewCopyText = Namespace.getJsonTreeViewCopyText as (node: any) => string
export const formatJsonTreeViewPath = Namespace.formatJsonTreeViewPath as (
  path: readonly (string | number)[],
) => string

export const PERSON = {
  name: 'Ada',
  age: 36,
  tags: ['math', 'logic'],
  address: { city: 'London' },
  active: true,
  spouse: null,
}

export const PERSON_IDS = ['/name', '/age', '/tags', '/address', '/active', '/spouse']
export const PERSON_OPEN_IDS = [
  '/name',
  '/age',
  '/tags',
  '/tags/0',
  '/tags/1',
  '/address',
  '/address/city',
  '/active',
  '/spouse',
]

/** Containers at three levels: `/a`, `/a/b`, `/a/b/c` and `/d`. */
export const DEEP = { a: { b: { c: [1, 2] } }, d: { e: 2 } }

export const KEYS = { b: 1, '10': 2, '2': 3, 'a/b': 4, 'm~n': 5 }

export const BIG_NUMBER = 12345678901234567890n
export const A_DATE = new Date(Date.UTC(2026, 10, 13, 10, 30, 0))
export const A_DATE_TEXT = '2026-11-13T10:30:00.000Z'

const HOLES = [1, 2, 3]
Reflect.deleteProperty(HOLES, 1)

/** One member of each leaf type, a container and a hole. */
export const TYPES = {
  text: 'text',
  nan: Number.NaN,
  negativeZero: -0,
  infinity: Infinity,
  negativeInfinity: -Infinity,
  big: BIG_NUMBER,
  date: A_DATE,
  invalid: new Date(Number.NaN),
  missing: undefined,
  holes: HOLES,
}

export function makeCycle() {
  const loop: Record<string, unknown> = { name: 'loop' }
  loop.self = loop
  const shared = { n: 1 }
  const value: Record<string, unknown> = { loop, first: shared, second: shared }
  value.me = value
  return value
}

export const range = (length: number) => Array.from({ length }, (_, index) => index)

export const DEFAULT_TYPE_WORDS = {
  object: 'object',
  array: 'array',
  string: 'string',
  number: 'number',
  boolean: 'boolean',
  null: 'null',
  bigint: 'big integer',
  date: 'date',
  undefined: 'undefined',
  circular: 'circular reference',
  range: 'range',
}

export interface Remote<Methods> {
  current: Methods | null
}
export const remote = <Methods,>(): Remote<Methods> => ({ current: null })

export interface RowOptions {
  itemProps?: (node: any) => Record<string, any>
  suffix?: string
}

/** The documented row: toggle, key, separator, value and count in the content, then the group. */
export function renderRow(node: any, options: RowOptions = {}) {
  const suffix = options.suffix ?? ''
  const id = (kind: string) => `${kind}-${node.id}${suffix}`
  return (
    <JsonTreeView.Item node={node} data-testid={id('item')} {...options.itemProps?.(node)}>
      <JsonTreeView.ItemContent data-testid={id('content')}>
        <JsonTreeView.ItemToggle data-testid={id('toggle')} />
        <JsonTreeView.Key data-testid={id('key')} />
        {node.key !== null ? ': ' : null}
        <JsonTreeView.Value data-testid={id('value')} />{' '}
        <JsonTreeView.Count data-testid={id('count')} />
      </JsonTreeView.ItemContent>
      <JsonTreeView.Group data-testid={id('group')} />
    </JsonTreeView.Item>
  )
}

export interface ViewerProps {
  value?: unknown
  rootProps?: Record<string, any>
  label?: string | null
  itemProps?: (node: any) => Record<string, any>
  suffix?: string
}

export function Viewer(props: ViewerProps) {
  const { rootProps = {}, label = 'Person', itemProps, suffix = '' } = props
  const value = 'value' in props ? props.value : PERSON
  return (
    <JsonTreeView.Root
      data-testid={`root${suffix}`}
      value={value}
      aria-label={label ?? undefined}
      {...rootProps}
    >
      {(node: any) => renderRow(node, { itemProps, suffix })}
    </JsonTreeView.Root>
  )
}

/** `PERSON` named "Person", with a paragraph of text outside the tree to select. */
export function Basic(props: ViewerProps) {
  return (
    <div>
      <p data-testid="outside">Text outside the tree</p>
      <Viewer {...props} />
    </div>
  )
}

export const Types = (props: ViewerProps) => <Basic value={TYPES} {...props} />
const CYCLE = makeCycle()
export const Cycle = (props: ViewerProps) => <Basic value={CYCLE} {...props} />
export const Primitive = (props: ViewerProps) => <Basic value={42} {...props} />
export const EmptyObject = (props: ViewerProps) => <Basic value={{}} {...props} />
export const LongArray = (props: ViewerProps) => <Basic value={range(250)} {...props} />
export const HugeArray = (props: ViewerProps) => <Basic value={range(100_000)} {...props} />
export const Sorted = (props: ViewerProps) => (
  <Basic value={KEYS} {...props} rootProps={{ sortKeys: true, ...props.rootProps }} />
)
export const Keys = (props: ViewerProps) => <Basic value={KEYS} {...props} />
export const Server = (props: ViewerProps) => <Basic {...props} />

/** The same Root as `Basic`, twice on one page: the second one's test ids end in `-2`. */
export function Two(props: { first?: Record<string, any>; second?: Record<string, any> }) {
  return (
    <div>
      <Viewer label="First" rootProps={props.first} />
      <Viewer label="Second" suffix="-2" rootProps={props.second} />
    </div>
  )
}

export interface ControlledProps extends ViewerProps {
  initial?: string[]
  alternate?: unknown
  onExpandedChange?: (ids: string[], details: any) => void
  app?: Remote<{ setValue(value: unknown): void; setExpanded(ids: string[]): void }>
}

/** `expanded` from state, a button that switches `value` to a second value of the same shape. */
export function Controlled(props: ControlledProps) {
  const {
    initial = ['/address'],
    alternate,
    onExpandedChange,
    app,
    value = PERSON,
    ...rest
  } = props
  const [current, setCurrent] = React.useState<unknown>(value)
  const [expanded, setExpanded] = React.useState<string[]>(initial)
  if (app) {
    app.current = { setValue: setCurrent, setExpanded }
  }
  return (
    <div>
      <button type="button" data-testid="set-value" onClick={() => setCurrent(alternate)}>
        Set value
      </button>
      <Viewer
        {...rest}
        value={current}
        rootProps={{
          expanded,
          onExpandedChange: (ids: string[], details: any) => {
            onExpandedChange?.(ids, details)
            setExpanded(ids)
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export interface SearchProps extends ViewerProps {
  initialQuery?: string
  app?: Remote<{
    setQuery(query: string): void
    setQueryTarget(target: 'all' | 'keys' | 'values'): void
  }>
}

/** `query` and `queryTarget` from state; the test sets it through `app`. */
export function Search(props: SearchProps) {
  const { initialQuery = '', app, ...rest } = props
  const [query, setQuery] = React.useState(initialQuery)
  const [queryTarget, setQueryTarget] = React.useState<'all' | 'keys' | 'values'>(
    rest.rootProps?.queryTarget ?? 'all',
  )
  if (app) {
    app.current = { setQuery, setQueryTarget }
  }
  return <Basic {...rest} rootProps={{ query, queryTarget, ...rest.rootProps }} />
}

/** The documented copy recipe: the highlighted node's path and a Clipboard Trigger for its text. */
export function Toolbar(props: ViewerProps) {
  const [node, setNode] = React.useState<any>(null)
  const nodeRef = React.useRef<any>(null)
  nodeRef.current = node
  return (
    <div>
      <div>
        <span data-testid="path">{node ? formatJsonTreeViewPath(node.path) : ''}</span>
        <Clipboard.Root
          value={() => (nodeRef.current ? getJsonTreeViewCopyText(nodeRef.current) : '')}
        >
          <Clipboard.Trigger data-testid="copy-value" aria-label="Copy value">
            Copy value
          </Clipboard.Trigger>
        </Clipboard.Root>
        <Clipboard.Root
          value={() => (nodeRef.current ? formatJsonTreeViewPath(nodeRef.current.path) : '')}
        >
          <Clipboard.Trigger data-testid="copy-path" aria-label="Copy path">
            Copy path
          </Clipboard.Trigger>
        </Clipboard.Root>
      </div>
      <Viewer
        {...props}
        rootProps={{
          onHighlightChange: (next: any) => setNode(next),
          ...props.rootProps,
        }}
      />
    </div>
  )
}

const CSS = `
.jtv-virtual { height: 300px; overflow: auto; }
.jtv-virtual [role="treeitem"] { box-sizing: border-box; height: 24px; margin: 0; }
`

/** The Chromium tests' layout: a 300 px scroll box and 24 px rows. A stylesheet in the head. */
export function useFixtureStyles() {
  let sheet: HTMLStyleElement | null = null
  beforeAll(() => {
    sheet = document.createElement('style')
    sheet.textContent = CSS
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet?.remove()
  })
}

export function Virtual(props: ViewerProps & { rows?: number }) {
  const { rows = 60, ...rest } = props
  const value = React.useMemo(
    () => (props.value !== undefined ? props.value : range(rows).map((index) => ({ index }))),
    [props.value, rows],
  )
  return (
    <Viewer
      {...rest}
      value={value}
      rootProps={{ virtualized: true, className: 'jtv-virtual', ...rest.rootProps }}
    />
  )
}

export function Rtl(props: ViewerProps) {
  return (
    <DirectionProvider direction="rtl">
      <Basic {...props} />
    </DirectionProvider>
  )
}

export const ARABIC_KEY = 'اسم'

// ---------------------------------------------------------------------------------------------
// Finders and readers.

/** The elements showing `text` outside the status region: the Root's own Empty element. */
export const emptyElements = (text = 'No matches', suffix = '') =>
  screen.queryAllByText(text).filter((element) => element !== status(suffix))

export const tree = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const item = (id: string, suffix = '') => screen.getByTestId(`item-${id}${suffix}`)
export const queryItem = (id: string, suffix = '') => screen.queryByTestId(`item-${id}${suffix}`)
export const content = (id: string, suffix = '') => screen.getByTestId(`content-${id}${suffix}`)
export const toggle = (id: string, suffix = '') => screen.queryByTestId(`toggle-${id}${suffix}`)
export const keyPart = (id: string, suffix = '') => screen.queryByTestId(`key-${id}${suffix}`)
export const valuePart = (id: string, suffix = '') => screen.queryByTestId(`value-${id}${suffix}`)
export const countPart = (id: string, suffix = '') => screen.queryByTestId(`count-${id}${suffix}`)
export const groupPart = (id: string, suffix = '') => screen.queryByTestId(`group-${id}${suffix}`)
export const outside = () => screen.getByTestId('outside')

/** The Root's next sibling: Tree's status region. */
export const status = (suffix = '') => tree(suffix).nextElementSibling as HTMLElement
/** The hidden `div` after the status region. */
export const descriptions = (suffix = '') => status(suffix).nextElementSibling as HTMLElement
/** The region's text without the marker a repeated message gets. */
export const announced = (suffix = '') => (status(suffix).textContent ?? '').replace(/⁠/g, '')

export function idOf(element: Element, suffix = '') {
  const testId = element.getAttribute('data-testid')!
  return testId.slice('item-'.length, testId.length - suffix.length)
}

export const treeItems = (suffix = '') =>
  Array.from(tree(suffix).querySelectorAll<HTMLElement>('[role="treeitem"]'))

/** The ids of the rendered items, in document order. */
export const visible = (suffix = '') => treeItems(suffix).map((element) => idOf(element, suffix))

const words = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()

/** The item's name: the text of the element its `aria-labelledby` points at. */
export function nameOf(element: Element) {
  const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
  return words(ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' '))
}

/** The item's description: the text of the elements its `aria-describedby` points at. */
export function descriptionOf(element: Element) {
  const ids = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  return words(ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' '))
}

export const textOf = (element: Element | null) => words(element?.textContent ?? '')
export const marksOf = (element: Element | null) =>
  Array.from(element?.querySelectorAll('mark') ?? []).map((mark) => mark.textContent)
export const matching = (suffix = '') =>
  treeItems(suffix)
    .filter((element) => element.hasAttribute('data-match'))
    .map((element) => idOf(element, suffix))

export const levelOf = (element: Element) => element.getAttribute('aria-level')
export const levelStyle = (element: HTMLElement) => cssVariable(element, '--tree-item-level')

export function nodeOf(value: unknown, type = 'object', extra: Record<string, unknown> = {}) {
  return {
    id: '',
    type,
    key: null,
    value,
    path: [],
    level: 1,
    count: null,
    range: null,
    text: '',
    ...extra,
  }
}

// ---------------------------------------------------------------------------------------------
// Events.

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/**
 * A `keydown` on `target`, focused first (a browser sends keys to the focused element only);
 * `true` when nothing called `preventDefault()`.
 */
export async function keyDown(key: string, init: Record<string, any> = {}, target?: HTMLElement) {
  if (target && target !== document.activeElement) {
    await focus(target)
  }
  const element = (target ?? document.activeElement) as HTMLElement
  let notPrevented = true
  await act(async () => {
    notPrevented = fireEvent.keyDown(element, { key, ...init })
  })
  return notPrevented
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await Promise.resolve()
    }
  })
}

export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

export const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
/** The platform's copy shortcut: Meta+C on Apple platforms, Ctrl+C elsewhere. */
export const COPY: Record<string, any> = {
  code: 'KeyC',
  ...(isApple() ? { metaKey: true } : { ctrlKey: true }),
}

/**
 * Presses the copy shortcut and records what had happened when the `keydown` reached the
 * document, after the component's own handler: the calls of `spy` and whether it was prevented.
 */
export async function copyAndRecord(
  target: HTMLElement,
  spy: { mock: { calls: any[][] } },
  init: Record<string, any> = COPY,
) {
  const seen = { calls: -1, defaultPrevented: false }
  const listener = (event: Event) => {
    seen.calls = spy.mock.calls.length
    seen.defaultPrevented = event.defaultPrevented
  }
  document.addEventListener('keydown', listener)
  try {
    await keyDown('c', init, target)
  } finally {
    document.removeEventListener('keydown', listener)
  }
  await settle()
  return seen
}

/** Selects the text of `element`, as dragging over it does. */
export function selectText(element: Element) {
  const selection = window.getSelection()!
  const selected = document.createRange()
  selected.selectNodeContents(element)
  selection.removeAllRanges()
  selection.addRange(selected)
}

export function clearSelection() {
  window.getSelection()?.removeAllRanges()
}
