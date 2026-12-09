import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JsonTreeView } from '../src/json-tree-view'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')
const items = (container: Element) =>
  [...container.querySelectorAll('[role="treeitem"]')] as HTMLElement[]
const itemOf = (container: Element, text: string) =>
  items(container).find((item) => item.querySelector('bdi')?.textContent === text)!

const DATA = {
  name: 'Ada',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London' },
  manager: null,
}

const template = (node: any) =>
  h(JsonTreeView.Item, { node, 'data-testid': 'item' }, () => [
    h(JsonTreeView.ItemContent, null, () => [
      h(JsonTreeView.ItemToggle, { keepMounted: true }, () => '>'),
      h(JsonTreeView.Key),
      node.key !== null ? ': ' : null,
      h(JsonTreeView.Value),
      h(JsonTreeView.Count),
    ]),
    h(JsonTreeView.Group),
  ])

const view = (props: Record<string, unknown> = {}, value: unknown = DATA) =>
  h(
    JsonTreeView.Root,
    { 'aria-label': 'Profile', 'data-testid': 'root', value, ...props },
    { default: template },
  )

const serverRender = () => h('div', [view({ defaultExpandedDepth: 2 })])

describe('JsonTreeView: the idioms of the JSON Tree View before the primitive', () => {
  it('renders on the server and hydrates without logging', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="tree"')
    expect(html).toContain('Ada')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(items(container).length).toBeGreaterThan(5)
  })

  it('renders a tree for the value: the root node, its members at the default depth, the status region and the descriptions', async () => {
    const container = mount(() => view())
    await settle()
    const root = container.querySelector('[data-testid="root"]') as HTMLElement
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('tree')
    expect(root.getAttribute('aria-label')).toBe('Profile')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.getAttribute('aria-keyshortcuts')).toBe('Control+C Meta+C')
    expect(root.hasAttribute('data-filtering')).toBe(false)
    expect(root.hasAttribute('data-empty')).toBe(false)
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    const descriptions = status.nextElementSibling as HTMLElement
    expect(descriptions.hasAttribute('hidden')).toBe(true)
    expect(descriptions.querySelectorAll('span').length).toBeGreaterThan(0)
    const all = items(container)
    expect(all[0].getAttribute('aria-level')).toBe('1')
    expect(all[0].getAttribute('data-type')).toBe('string')
    expect(all[0].getAttribute('aria-setsize')).toBe('5')
    expect(all).toHaveLength(5 + 3)
    expect(itemOf(container, 'name').getAttribute('data-type')).toBe('string')
    expect(itemOf(container, 'roles').getAttribute('aria-expanded')).toBe('true')
    expect(itemOf(container, 'address').getAttribute('aria-expanded')).toBe('true')
  })

  it('shows the key, the value and the count of a node as text, with the type as data-type', async () => {
    const container = mount(() => view())
    await settle()
    const name = itemOf(container, 'name')
    const bdi = [...name.querySelectorAll('bdi')]
    expect(bdi.map((element) => element.textContent)).toEqual(['name', '"Ada"'])
    expect(bdi[0].getAttribute('data-type')).toBe('string')
    expect(bdi[1].getAttribute('data-type')).toBe('string')
    expect(itemOf(container, 'active').querySelectorAll('bdi')[1].textContent).toBe('true')
    expect(itemOf(container, 'manager').querySelectorAll('bdi')[1].textContent).toBe('null')
    const roles = itemOf(container, 'roles')
    expect(roles.querySelector('span:not([aria-hidden])')?.textContent).toMatch(/2/)
    expect(roles.getAttribute('aria-describedby')).toMatch(/\S/)
  })

  it('describes each item by the description of its type', async () => {
    const container = mount(() => view())
    await settle()
    const root = container.querySelector('[data-testid="root"]') as HTMLElement
    const descriptions = root.nextElementSibling!.nextElementSibling as HTMLElement
    const ids = [...descriptions.querySelectorAll('span')].map((span) => span.id)
    const described = itemOf(container, 'name').getAttribute('aria-describedby')!.split(' ')
    expect(described.some((id) => ids.includes(id))).toBe(true)
  })

  it('exposes the Root and an Item element as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(
        JsonTreeView.Root,
        { ref: rootRef, 'aria-label': 'x', value: { a: 1 }, 'data-testid': 'root' },
        { default: template },
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(container.querySelector('[data-testid="root"]'))
  })

  it('opens and closes a container with the toggle and the arrow keys, with expandedChange then update:expanded', async () => {
    const expandedChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      view({ onExpandedChange: expandedChange, 'onUpdate:expanded': model }),
    )
    await settle()
    const roles = itemOf(container, 'roles')
    expect(items(container).filter((item) => item.getAttribute('aria-level') === '2')).toHaveLength(
      3,
    )
    ;(roles.querySelector('span[aria-hidden="true"]') as HTMLElement).click()
    await settle()
    expect(expandedChange).toHaveBeenCalledTimes(1)
    expect(expandedChange.mock.calls[0][0]).toEqual(['/address'])
    expect(expandedChange.mock.calls[0][1].reason).toBe('pointer')
    expect(model).toHaveBeenCalledTimes(1)
    expect(itemOf(container, 'roles').getAttribute('aria-expanded')).toBe('false')
    expect(items(container).filter((item) => item.getAttribute('aria-level') === '2')).toHaveLength(
      1,
    )
    roles.focus()
    key(roles, 'ArrowRight')
    await settle()
    expect(itemOf(container, 'roles').getAttribute('aria-expanded')).toBe('true')
    expect(expandedChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    key(roles, 'ArrowLeft')
    await settle()
    expect(itemOf(container, 'roles').getAttribute('aria-expanded')).toBe('false')
  })

  it('takes defaultExpandedDepth, defaultExpanded and a controlled expanded', async () => {
    const closed = mount(() => view({ defaultExpandedDepth: 0 }))
    await settle()
    expect(items(closed)).toHaveLength(5)
    expect(itemOf(closed, 'roles').getAttribute('aria-expanded')).toBe('false')
    const deep = mount(() => view({ defaultExpandedDepth: 2 }))
    await settle()
    expect(items(deep).length).toBeGreaterThanOrEqual(5 + 3)
    const listed = mount(() => view({ defaultExpanded: ['', '/roles'] }))
    await settle()
    expect(itemOf(listed, 'roles').getAttribute('aria-expanded')).toBe('true')
    expect(itemOf(listed, 'address').getAttribute('aria-expanded')).toBe('false')
    const controlled = ref<string[]>([''])
    const model = mount(() =>
      view({
        expanded: controlled.value,
        'onUpdate:expanded': (next: string[]) => (controlled.value = next),
      }),
    )
    await settle()
    controlled.value = ['', '/address']
    await settle()
    expect(itemOf(model, 'address').getAttribute('aria-expanded')).toBe('true')
  })

  it('filters with a query: matches in a mark, the ancestors shown and data-filtering', async () => {
    const query = ref('lond')
    const container = mount(() => view({ query: query.value }))
    await settle()
    const root = container.querySelector('[data-testid="root"]') as HTMLElement
    expect(root.hasAttribute('data-filtering')).toBe(true)
    const marks = [...container.querySelectorAll('mark')]
    expect(marks.map((mark) => mark.textContent?.toLowerCase())).toContain('lond')
    expect(items(container).some((item) => item.querySelector('bdi')?.textContent === 'name')).toBe(
      false,
    )
    expect(itemOf(container, 'address')).toBeTruthy()
    query.value = 'zzzz'
    await settle()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.textContent).toMatch(/\S/)
    query.value = ''
    await settle()
    expect(root.hasAttribute('data-filtering')).toBe(false)
    expect(items(container).length).toBeGreaterThan(1)
  })

  it('reports the number of matches with matchCountChange', async () => {
    vi.useFakeTimers()
    try {
      const matches = vi.fn()
      const query = ref('')
      const container = mount(() => view({ query: query.value, onMatchCountChange: matches }))
      container.remove()
      query.value = 'a'
      await nextTick()
      await vi.advanceTimersByTimeAsync(400)
      expect(matches.mock.calls.length).toBeGreaterThan(0)
      expect(typeof matches.mock.calls.at(-1)![0]).toBe('number')
    } finally {
      vi.useRealTimers()
    }
  })

  it('sorts the keys of an object with sortKeys and leaves arrays alone', async () => {
    const container = mount(() =>
      view({ sortKeys: true, defaultExpandedDepth: 2 }, { b: 1, a: 2, list: [3, 1] }),
    )
    await settle()
    const keys = items(container).map((item) => item.querySelector('bdi')?.textContent)
    expect(keys.slice(0, 3)).toEqual(['a', 'b', 'list'])
  })

  it('groups the members of a long array in ranges at rangeThreshold', async () => {
    const container = mount(() =>
      view({ rangeThreshold: 2, defaultExpandedDepth: 3 }, { list: [1, 2, 3, 4, 5] }),
    )
    await settle()
    expect(items(container).some((item) => item.getAttribute('data-type') === 'range')).toBe(true)
  })

  it('reports the focused node with highlightChange and takes the items as treeitems with a tab stop', async () => {
    const highlighted = vi.fn()
    const container = mount(() => view({ onHighlightChange: highlighted }))
    await settle()
    expect(items(container).filter((item) => item.getAttribute('tabindex') === '0')).toHaveLength(1)
    const name = itemOf(container, 'name')
    name.focus()
    await settle()
    expect(highlighted.mock.calls.at(-1)![0].id).toBe('/name')
    expect(name.hasAttribute('data-highlighted')).toBe(true)
  })

  it('leaves the keyboard shortcut out of the Root with copyable false', async () => {
    const container = mount(() => view({ copyable: false }))
    await settle()
    expect(
      (container.querySelector('[data-testid="root"]') as HTMLElement).hasAttribute(
        'aria-keyshortcuts',
      ),
    ).toBe(false)
  })

  it('renders an empty object as a root node with no members and an Item without a node as nothing', async () => {
    const container = mount(() => view({}, {}))
    await settle()
    expect(items(container)).toHaveLength(1)
    const none = mount(() =>
      h(
        JsonTreeView.Root,
        { 'aria-label': 'x', value: 1 },
        { default: () => h(JsonTreeView.Item, { 'data-testid': 'none' }) },
      ),
    )
    await settle()
    expect(none.querySelector('[data-testid="none"]')).toBeNull()
    clearLogs()
  })

  it('takes class, className, style and render on the Item and a render on the Root', async () => {
    const container = mount(() =>
      h(
        JsonTreeView.Root,
        { 'aria-label': 'x', value: { a: 1 }, class: 'own', 'data-testid': 'root' },
        {
          default: (node: any) =>
            h(JsonTreeView.Item, { node, className: 'item-class', style: { top: '1px' } }, () =>
              h(JsonTreeView.ItemContent, null, () => h(JsonTreeView.Value, { render: h('b') })),
            ),
        },
      ),
    )
    await settle()
    expect(
      (container.querySelector('[data-testid="root"]') as HTMLElement).classList.contains('own'),
    ).toBe(true)
    const item = items(container)[0]
    expect(item.classList.contains('item-class')).toBe(true)
    expect(item.style.top).toBe('1px')
    expect(item.style.getPropertyValue('--tree-item-level')).toBe('1')
    expect(container.querySelector('b')).not.toBeNull()
  })

  it('throws for a part outside a Root and an Item part outside an Item', async () => {
    expect(() => mount(() => h(JsonTreeView.Key))).toThrow(/Context is missing/)
    clearLogs()
    expect(() =>
      mount(() =>
        h(
          JsonTreeView.Root,
          { 'aria-label': 'x', value: 1 },
          { default: () => h(JsonTreeView.Key) },
        ),
      ),
    ).toThrow(/Context is missing/)
    clearLogs()
  })

  it('warns while nothing names the tree', async () => {
    mount(() => h(JsonTreeView.Root, { value: 1 }, { default: template }))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(logged()).toMatch(/JSON|Tree/i)
    clearLogs()
  })
})
