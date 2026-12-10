import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import JsonTreeViewAuditFixture from './fixtures/JsonTreeViewAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(JsonTreeViewAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    get,
    root: () => get('root'),
    item: (id: string) => get(`item-${id}`),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(element: HTMLElement) {
      element.click()
      await settle()
    },
    async key(element: HTMLElement, key: string, init: KeyboardEventInit = {}) {
      element.focus()
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

describe('JsonTreeView: structure', () => {
  it('renders a read-only tree of the top-level members, each with its level and name', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('tree')
    expect(view.root().getAttribute('aria-label')).toBe('Person')
    expect(view.root().getAttribute('aria-orientation')).toBe('vertical')
    expect(view.root().getAttribute('data-orientation')).toBe('vertical')
    const name = view.item('/name')
    expect(name.tagName).toBe('DIV')
    expect(name.getAttribute('role')).toBe('treeitem')
    expect(name.getAttribute('aria-level')).toBe('1')
    expect(name.getAttribute('data-type')).toBe('string')
    expect(name.getAttribute('aria-labelledby')).toBe(view.get('content-/name').id)
    expect(view.item('/age').getAttribute('data-type')).toBe('number')
    expect(view.item('/tags').getAttribute('data-type')).toBe('array')
    expect(view.item('/address').getAttribute('data-type')).toBe('object')
    expect(view.item('/name').hasAttribute('aria-selected')).toBe(false)
  })

  it('renders the Key, the Value and the Count of each row', async () => {
    const view = await render()
    expect(view.get('key-/name').tagName).toBe('BDI')
    expect(view.get('key-/name').textContent).toBe('name')
    expect(view.get('key-/name').getAttribute('data-type')).toBe('string')
    expect(view.get('value-/name').tagName).toBe('BDI')
    expect(view.get('value-/name').textContent).toContain('Ada')
    expect(view.get('value-/age').textContent).toBe('36')
    expect(view.get('count-/tags').tagName).toBe('SPAN')
    expect(view.get('count-/tags').textContent).not.toBe('')
    expect(view.get('count-/name')).toBeNull()
  })

  it('opens a container with its Toggle and renders its members in the Group', async () => {
    const view = await render({ root: { defaultExpandedDepth: 0 } })
    expect(view.item('/tags').getAttribute('aria-expanded')).toBe('false')
    expect(view.get('group-/tags')).toBeNull()
    await view.click(view.get('toggle-/tags'))
    expect(view.item('/tags').getAttribute('aria-expanded')).toBe('true')
    const group = view.get('group-/tags')
    expect(group.getAttribute('role')).toBe('group')
    expect(view.item('/tags/0').getAttribute('aria-level')).toBe('2')
    expect(view.get('key-/tags/0').getAttribute('data-index')).toBe('0')
    expect(view.get('value-/tags/0').textContent).toContain('math')
  })

  it('opens the containers down to defaultExpandedDepth and follows a controlled expanded', async () => {
    const view = await render({ root: { defaultExpandedDepth: 2 } })
    expect(view.item('/address').getAttribute('aria-expanded')).toBe('true')
    expect(view.item('/address/city')).not.toBeNull()
    const controlled = await render({ root: { expanded: ['/tags'] } })
    expect(controlled.item('/tags').getAttribute('aria-expanded')).toBe('true')
    expect(controlled.item('/address').getAttribute('aria-expanded')).toBe('false')
  })

  it('reports the expansion with onExpandedChange', async () => {
    const onExpandedChange = vi.fn()
    const view = await render({ root: { defaultExpandedDepth: 0, onExpandedChange } })
    await view.click(view.get('toggle-/tags'))
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange.mock.calls[0][0]).toContain('/tags')
    expect(onExpandedChange.mock.calls[0][1].reason).toBe('pointer')
  })

  it('renders a status region and the type descriptions after the Root', async () => {
    const view = await render()
    const status = view.root().nextElementSibling as HTMLElement
    expect(status.getAttribute('aria-live')).toBe('polite')
    const descriptions = status.nextElementSibling as HTMLElement
    expect(descriptions.hasAttribute('hidden')).toBe(true)
    const spans = [...descriptions.querySelectorAll('span')]
    expect(spans.length).toBeGreaterThan(0)
    const ids = new Set(spans.map((span) => span.id))
    const described = view.item('/name').getAttribute('aria-describedby')!
    expect(ids.has(described.split(' ').at(-1)!)).toBe(true)
  })

  it('keeps one tab stop and moves focus with the arrow keys', async () => {
    const onHighlightChange = vi.fn()
    const view = await render({ root: { onHighlightChange } })
    expect(view.item('/name').getAttribute('tabindex')).toBe('0')
    expect(view.item('/age').getAttribute('tabindex')).toBe('-1')
    await view.key(view.item('/name'), 'ArrowDown')
    expect(document.activeElement).toBe(view.item('/age'))
    expect(view.item('/age').hasAttribute('data-highlighted')).toBe(true)
    expect(onHighlightChange.mock.calls.at(-1)![0].id).toBe('/age')
  })

  it('orders the keys with sortKeys', async () => {
    const view = await render({ root: { sortKeys: true, defaultExpandedDepth: 0 } })
    const ids = [...view.root().querySelectorAll('[role="treeitem"]')].map((element) =>
      element.getAttribute('data-testid'),
    )
    expect(ids).toEqual(['item-/address', 'item-/age', 'item-/name', 'item-/tags'])
  })
})

describe('JsonTreeView: query and copy', () => {
  it('filters to the matches, marks them and reports the count', async () => {
    const onMatchCountChange = vi.fn()
    const view = await render({ root: { query: 'math', expanded: ['/tags'], onMatchCountChange } })
    expect(view.root().hasAttribute('data-filtering')).toBe(true)
    expect(view.item('/name')).toBeNull()
    expect(view.item('/tags')).not.toBeNull()
    expect(view.get('value-/tags/0').querySelector('mark')!.textContent).toBe('math')
    await vi.waitFor(() => expect(onMatchCountChange).toHaveBeenCalledWith(1))
  })

  it('renders the Empty message when the query matches nothing', async () => {
    const view = await render({ root: { query: 'zzz' } })
    expect(view.root().hasAttribute('data-empty')).toBe(true)
    expect(view.root().textContent).toContain('No matches')
    expect(view.root().querySelector('[role="treeitem"]')).toBeNull()
  })

  it('advertises Ctrl+C when copyable and reports the copy', async () => {
    const onItemCopy = vi.fn()
    const view = await render({ root: { copyable: true, onItemCopy } })
    expect(view.root().getAttribute('aria-keyshortcuts')).toBe('Control+C Meta+C')
    await view.key(view.item('/name'), 'c', { ctrlKey: true })
    await vi.waitFor(() => expect(onItemCopy).toHaveBeenCalledTimes(1))
    expect(onItemCopy.mock.calls[0][0].node.id).toBe('/name')
  })

  it('leaves aria-keyshortcuts out when not copyable', async () => {
    const view = await render({ root: { copyable: false } })
    expect(view.root().hasAttribute('aria-keyshortcuts')).toBe(false)
  })
})

describe('JsonTreeView: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({ root: { defaultExpandedDepth: 2 } })
    await view.update({})
    const refs = view.seen.refs
    expect(refs.root).toBe(view.root())
    for (const part of ['item', 'content', 'toggle', 'key', 'value', 'count', 'group']) {
      expect(view.container.contains(refs[part])).toBe(true)
      expect(refs[part].getAttribute('data-testid')).toMatch(new RegExp(`^${part}-/`))
    }
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        class: (state: any) => (state.filtering ? 'is-filtering' : 'is-plain'),
        style: (state: any) => (state.filtering ? undefined : 'color: red'),
        'data-extra': 'x',
        title: 'Root',
      },
      item: { class: (state: any) => `type-${state.type}`, style: 'opacity: 0.5' },
      key: { class: ['a', { b: true }] },
    })
    expect(view.root().className).toBe('is-plain')
    expect(view.root().style.color).toBe('red')
    expect(view.root().getAttribute('data-extra')).toBe('x')
    expect(view.root().title).toBe('Root')
    expect(view.item('/name').className).toBe('type-string')
    expect(view.item('/age').className).toBe('type-number')
    expect(view.item('/name').style.opacity).toBe('0.5')
    expect(view.get('key-/name').className).toBe('a b')
    await view.update({
      root: { query: 'a', class: (state: any) => (state.filtering ? 'is-filtering' : 'is-plain') },
    })
    expect(view.root().className).toBe('is-filtering')
  })

  it('renders a part through the render snippet with its props and state', async () => {
    for (const part of ['root', 'item', 'content', 'toggle', 'key', 'value']) {
      const view = await render({ renderPart: part, root: { defaultExpandedDepth: 1 } })
      const element = view.get(part === 'root' ? 'root' : `${part}-/tags`)
      expect(element.tagName).toBe('I')
      expect(element.hasAttribute('data-rendered')).toBe(true)
    }
    const view = await render({ renderPart: 'item' })
    expect(view.item('/tags').getAttribute('role')).toBe('treeitem')
    expect(view.item('/tags').getAttribute('data-rendered')).toBe('array')
  })

  it('calls the author handlers of the Root and the Item beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({ root: { onkeydown, defaultExpandedDepth: 0 }, item: { onclick } })
    await view.click(view.item('/tags'))
    expect(onclick).toHaveBeenCalled()
    expect(view.item('/tags').getAttribute('aria-expanded')).toBe('true')
    await view.key(view.item('/tags'), 'ArrowUp')
    expect(onkeydown).toHaveBeenCalled()
    expect(document.activeElement).toBe(view.item('/age'))
  })

  it('throws for a part outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(JsonTreeViewAuditFixture, { target: container, props: { variant: 'orphan' } }),
      )
    }).toThrow()
  })
})

describe('JsonTreeView: development warnings', () => {
  it('warns once when the Root has no accessible name', async () => {
    await render({ variant: 'unnamed' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('Tree')
  })

  it('warns when an Item has no node', async () => {
    await render({ variant: 'no-node' })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBeGreaterThan(0)
    expect(messages[0]).toContain('node')
  })
})
