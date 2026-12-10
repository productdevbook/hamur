import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { JsonTreeView } from '../src/json-tree-view'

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
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const items = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[role="treeitem"]'),
]
const keys = (container: Element) =>
  items(container).map((item) => item.querySelector('bdi')?.textContent)

const DATA = { name: 'ada', age: 36, tags: ['x', 'y'], nested: { ok: true, none: null } }

const template = (node: any) => (
  <JsonTreeView.Item node={node} data-testid={`item-${node.id}`}>
    <JsonTreeView.ItemContent data-testid={`content-${node.id}`}>
      <JsonTreeView.ItemToggle data-testid={`toggle-${node.id}`}>+</JsonTreeView.ItemToggle>
      <JsonTreeView.Key data-testid={`key-${node.id}`} />
      <JsonTreeView.Value data-testid={`value-${node.id}`} />
      <JsonTreeView.Count data-testid={`count-${node.id}`} />
    </JsonTreeView.ItemContent>
    <JsonTreeView.Group data-testid={`group-${node.id}`} />
  </JsonTreeView.Item>
)

function view(rootProps: Record<string, unknown> = {}) {
  return (
    <JsonTreeView.Root
      data-testid="root"
      aria-label="Data"
      value={DATA}
      defaultExpandedDepth={0}
      {...rootProps}
    >
      {template}
    </JsonTreeView.Root>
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

describe('JsonTreeView idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders the top-level keys as treeitems with their type, key, value and count', async () => {
    const { container } = render(() => view())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('tree')
    expect(root.getAttribute('aria-label')).toBe('Data')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.hasAttribute('aria-keyshortcuts')).toBe(true)
    expect(root.hasAttribute('data-filtering')).toBe(false)
    expect(keys(container)).toEqual(['name', 'age', 'tags', 'nested'])
    const item = items(container)[0]
    expect(item.getAttribute('role')).toBe('treeitem')
    expect(item.getAttribute('aria-level')).toBe('1')
    expect(item.getAttribute('data-type')).toBe('string')
    expect(item.hasAttribute('aria-describedby')).toBe(true)
    const rows = items(container)
    expect(rows[0].querySelector('bdi:nth-of-type(2)')?.textContent).toBe('"ada"')
    expect(rows[1].querySelector('bdi:nth-of-type(2)')?.textContent).toBe('36')
    expect(rows[2].getAttribute('aria-expanded')).toBe('false')
    expect(rows[2].querySelector('span:last-of-type')?.textContent).toBe('2 items')
    expect(rows[3].querySelector('span:last-of-type')?.textContent).toBe('2 keys')
    expect(rows[0].querySelector('[data-type] span')).toBeNull()
  })

  it('renders a hidden description for each type and a status region after the Root', async () => {
    const { container } = render(() => view())
    await settle()
    const item = items(container)[0]
    const describedBy = item.getAttribute('aria-describedby')!.split(' ')
    const description = container.querySelector<HTMLElement>(`[id="${describedBy[0]}"]`)!
    expect(description.tagName).toBe('SPAN')
    expect(description.textContent).not.toBe('')
    expect(description.parentElement?.hasAttribute('hidden')).toBe(true)
    const status = container.querySelector<HTMLElement>('[role="status"]')!
    expect(status.previousElementSibling).toBe(q(container, 'root'))
  })

  it('opens a container with its toggle and shows its members', async () => {
    const onExpandedChange = vi.fn()
    const { container } = render(() => view({ onExpandedChange }))
    await settle()
    const tags = items(container)[2]
    await click(tags.querySelector<HTMLElement>('[data-testid^="toggle-"]')!)
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange.mock.calls[0][1].reason).toBe('pointer')
    expect(tags.getAttribute('aria-expanded')).toBe('true')
    expect(keys(container)).toEqual(['name', 'age', 'tags', '0', '1', 'nested'])
    expect(items(container)[3].getAttribute('aria-level')).toBe('2')
    expect(tags.querySelector('[role="group"]')).not.toBeNull()
  })

  it('opens the containers up to defaultExpandedDepth and follows a controlled expanded', async () => {
    const first = render(() => view({ defaultExpandedDepth: 1 }))
    await settle()
    expect(keys(first.container)).toEqual(['name', 'age', 'tags', '0', '1', 'nested', 'ok', 'none'])
    first.unmount()
    const [expanded, setExpanded] = createSignal<string[]>([])
    const { container } = render(() =>
      view({
        get expanded() {
          return expanded()
        },
      }),
    )
    await settle()
    expect(keys(container)).toEqual(['name', 'age', 'tags', 'nested'])
    const tagsId = items(container)[2].dataset.testid!.replace('item-', '')
    setExpanded([tagsId])
    await settle()
    expect(keys(container)).toEqual(['name', 'age', 'tags', '0', '1', 'nested'])
  })

  it('walks the visible items with the arrow keys and opens with ArrowRight', async () => {
    const { container } = render(() => view())
    await settle()
    const [name, , tags] = items(container)
    expect(name.getAttribute('tabindex')).toBe('0')
    name.focus()
    await settle()
    await key(name, 'ArrowDown')
    await key(items(container)[1], 'ArrowDown')
    expect(document.activeElement).toBe(tags)
    await key(tags, 'ArrowRight')
    expect(tags.getAttribute('aria-expanded')).toBe('true')
    await key(tags, 'ArrowRight')
    expect(document.activeElement).toBe(items(container)[3])
    await key(items(container)[3], 'ArrowLeft')
    expect(document.activeElement).toBe(tags)
  })

  it('filters with query, marks the matches and reports the count', async () => {
    const onMatchCountChange = vi.fn()
    const { container } = render(() => view({ query: 'ad', onMatchCountChange }))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settle()
    expect(q(container, 'root').hasAttribute('data-filtering')).toBe(true)
    expect(container.querySelectorAll('mark').length).toBeGreaterThan(0)
    expect(container.querySelector('mark')?.textContent).toBe('ad')
    expect(onMatchCountChange).toHaveBeenLastCalledWith(1)
  })

  it('marks the Root empty and renders the no-matches text for a query that matches nothing', async () => {
    const { container } = render(() => view({ query: 'zzzz' }))
    await settle()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(items(container).filter((item) => !item.hasAttribute('hidden'))).toHaveLength(0)
    expect(q(container, 'root').textContent).toContain('No matches')
  })

  it('copies the focused value with Ctrl+C and reports it to onItemCopy', async () => {
    const onItemCopy = vi.fn()
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { container } = render(() => view({ onItemCopy }))
    await settle()
    const name = items(container)[0]
    name.focus()
    await settle()
    await key(name, 'c', { ctrlKey: true })
    await settle()
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(onItemCopy).toHaveBeenCalledTimes(1)
  })

  it('shows a range node for a large array and the range count', async () => {
    const { container } = render(() =>
      view({
        value: { big: Array.from({ length: 250 }, (_, index) => index) },
        rangeThreshold: 100,
        defaultExpandedDepth: 1,
      }),
    )
    await settle()
    const rows = items(container)
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.length).toBeLessThan(10)
  })

  it('sorts the keys of an object with sortKeys', async () => {
    const { container } = render(() => view({ sortKeys: 'asc' }))
    await settle()
    expect(keys(container)).toEqual(['age', 'name', 'nested', 'tags'])
  })

  it('gives className, style and render a function of the part state, with the type in it', async () => {
    const { container } = render(() => (
      <JsonTreeView.Root
        data-testid="root"
        aria-label="Data"
        value={{ a: 1 }}
        className={(state: { filtering: boolean }) => `root-${state.filtering}`}
      >
        {(node: any) => (
          <JsonTreeView.Item
            node={node}
            data-testid="item"
            className={(state: { type: string }) => `item-${state.type}`}
            render={(props: Record<string, unknown>, state: { type: string }) => (
              <section {...props} data-rendered={state.type} />
            )}
          >
            <JsonTreeView.ItemContent>
              <JsonTreeView.Value
                data-testid="value"
                className={(state: { type: string }) => `value-${state.type}`}
              />
            </JsonTreeView.ItemContent>
          </JsonTreeView.Item>
        )}
      </JsonTreeView.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-false')
    const item = q(container, 'item')
    expect(item.tagName).toBe('SECTION')
    expect(item.getAttribute('role')).toBe('treeitem')
    expect(item.className).toBe('item-number')
    expect(item.getAttribute('data-rendered')).toBe('number')
    expect(q(container, 'value').className).toBe('value-number')
    expect(q(container, 'value').tagName).toBe('BDI')
  })

  it('merges the author attributes and handlers, and calls refs with the elements', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    const { container } = render(() => (
      <JsonTreeView.Root
        data-testid="root"
        aria-label="Data"
        value={{ a: 1 }}
        id="my-tree"
        ref={(element: HTMLElement) => (root = element)}
        data-extra="x"
      >
        {(node: any) => (
          <JsonTreeView.Item node={node} data-testid="item" onClick={onClick}>
            <JsonTreeView.ItemContent>
              <JsonTreeView.Key />
            </JsonTreeView.ItemContent>
          </JsonTreeView.Item>
        )}
      </JsonTreeView.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(root?.id).toBe('my-tree')
    await click(q(container, 'item'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('warns when the Root has no accessible name and when it has no template', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => <JsonTreeView.Root value={{ a: 1 }}>{null as never}</JsonTreeView.Root>)
    await settle()
    const warnings = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(warnings.filter((text) => text.includes('no accessible name'))).toHaveLength(1)
    expect(warnings.length).toBeGreaterThan(1)
  })

  it('throws outside a Root, naming the parts that need one', () => {
    expect(message(() => <JsonTreeView.Item node={{ id: 'x' } as never} />)).toContain(
      'JsonTreeViewRootContext is missing',
    )
  })
})
