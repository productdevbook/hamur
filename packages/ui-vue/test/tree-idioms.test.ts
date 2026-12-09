import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Tree } from '../src/tree/index'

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
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')

interface Node {
  value: string
  label: string
  children?: Node[]
}

const NODES: Node[] = [
  {
    value: 'src',
    label: 'src',
    children: [
      { value: 'button', label: 'Button' },
      {
        value: 'forms',
        label: 'forms',
        children: [{ value: 'field', label: 'Field' }],
      },
    ],
  },
  { value: 'readme', label: 'README' },
]

const node = (entry: Node, props: Record<string, Record<string, unknown>> = {}): VNode =>
  h(
    Tree.Item,
    {
      key: entry.value,
      value: entry.value,
      'data-testid': `item-${entry.value}`,
      ...props[entry.value],
    },
    () => [
      h(Tree.ItemContent, { 'data-testid': `content-${entry.value}` }, () => [
        h(Tree.ItemToggle, { 'data-testid': `toggle-${entry.value}` }, () => '>'),
        h(Tree.ItemIndicator, { 'data-testid': `indicator-${entry.value}` }, () => 'x'),
        h(Tree.ItemText, { 'data-testid': `text-${entry.value}` }, () => entry.label),
      ]),
      entry.children
        ? h(Tree.Group, { 'data-testid': `group-${entry.value}` }, () =>
            entry.children!.map((child) => node(child, props)),
          )
        : null,
    ],
  )

const tree = (
  props: Record<string, unknown> = {},
  itemProps: Record<string, Record<string, unknown>> = {},
  nodes: Node[] = NODES,
) =>
  h(
    Tree.Root,
    { 'aria-label': 'Files', 'data-testid': 'root', ...props },
    {
      default: () => [
        ...nodes.map((entry) => node(entry, itemProps)),
        h(Tree.Empty, { 'data-testid': 'empty' }, () => 'No files'),
      ],
    },
  )

const serverRender = () =>
  h('div', [tree({ defaultExpanded: ['src'], defaultValue: 'button', name: 'file' })])

describe('Tree: the idioms of the Tree before the primitive', () => {
  it('renders a tree of items, a status region after the Root and nothing for the Empty part', async () => {
    const container = mount(() => tree({ defaultExpanded: ['src'] }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('tree')
    expect(root.getAttribute('aria-label')).toBe('Files')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    const src = byId(container, 'item-src')
    expect(src.tagName).toBe('DIV')
    expect(src.getAttribute('role')).toBe('treeitem')
    expect(src.id).toMatch(/^base-ui-/)
    expect(src.getAttribute('aria-level')).toBe('1')
    expect(src.getAttribute('aria-posinset')).toBe('1')
    expect(src.getAttribute('aria-setsize')).toBe('2')
    expect(src.getAttribute('aria-expanded')).toBe('true')
    expect(byId(container, 'item-readme').getAttribute('aria-expanded')).toBeNull()
    expect(byId(container, 'item-button').getAttribute('aria-level')).toBe('2')
    expect(byId(container, 'item-forms').getAttribute('aria-posinset')).toBe('2')
    expect(src.getAttribute('aria-labelledby')).toBe(byId(container, 'content-src').id)
    expect(byId(container, 'content-button').style.getPropertyValue('--tree-item-level')).toBe('2')
    expect(byId(container, 'text-button').tagName).toBe('SPAN')
    expect(byId(container, 'empty')).toBeNull()
  })

  it('exposes the Root and an Item element as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const itemRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(Tree.Root, { ref: rootRef, 'aria-label': 'x', 'data-testid': 'root' }, () =>
        h(Tree.Item, { ref: itemRef, value: 'a', 'data-testid': 'item-a' }),
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
    expect(itemRef.value!.$el).toBe(byId(container, 'item-a'))
  })

  it('mounts a Group while its item is open, keeps it with keepMounted and hides it while closed', async () => {
    const container = mount(() =>
      h(Tree.Root, { 'aria-label': 'x', defaultExpanded: ['a'] }, () => [
        h(Tree.Item, { value: 'a', 'data-testid': 'item-a' }, () => [
          h(Tree.ItemContent, null, () => h(Tree.ItemText, null, () => 'a')),
          h(Tree.Group, { 'data-testid': 'group-a' }, () =>
            h(Tree.Item, { value: 'a1', 'data-testid': 'item-a1' }),
          ),
        ]),
        h(Tree.Item, { value: 'b', 'data-testid': 'item-b' }, () => [
          h(Tree.ItemContent, null, () => h(Tree.ItemText, null, () => 'b')),
          h(Tree.Group, { 'data-testid': 'group-b' }, () =>
            h(Tree.Item, { value: 'b1', 'data-testid': 'item-b1' }),
          ),
        ]),
        h(Tree.Item, { value: 'c', 'data-testid': 'item-c' }, () => [
          h(Tree.ItemContent, null, () => h(Tree.ItemText, null, () => 'c')),
          h(Tree.Group, { 'data-testid': 'group-c', keepMounted: true }, () =>
            h(Tree.Item, { value: 'c1', 'data-testid': 'item-c1' }),
          ),
        ]),
      ]),
    )
    await settle()
    const open = byId(container, 'group-a')
    expect(open.getAttribute('role')).toBe('group')
    expect(open.hasAttribute('data-open')).toBe(true)
    expect(byId(container, 'group-b')).toBeNull()
    const kept = byId(container, 'group-c')
    expect(kept.hasAttribute('hidden')).toBe(true)
    expect(kept.hasAttribute('data-closed')).toBe(true)
    expect(byId(container, 'item-c').getAttribute('aria-expanded')).toBe('false')
  })

  it('opens and closes an item with the toggle and with the arrow keys, with expandedChange then update:expanded', async () => {
    const expandedChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      tree({ onExpandedChange: expandedChange, 'onUpdate:expanded': model }),
    )
    await settle()
    expect(byId(container, 'group-src')).toBeNull()
    expect(byId(container, 'toggle-readme')).toBeNull()
    byId(container, 'toggle-src').click()
    await settle()
    expect(expandedChange).toHaveBeenCalledTimes(1)
    expect(expandedChange.mock.calls[0][0]).toEqual(['src'])
    expect(expandedChange.mock.calls[0][1].reason).toBe('pointer')
    expect(expandedChange.mock.calls[0][1].item).toBe('src')
    expect(expandedChange.mock.calls[0][1].open).toBe(true)
    expect(model.mock.calls).toEqual([[['src']]])
    expect(byId(container, 'group-src')).not.toBeNull()
    expect(byId(container, 'item-src').getAttribute('aria-expanded')).toBe('true')
    expect(byId(container, 'item-src').hasAttribute('data-expanded')).toBe(true)
    byId(container, 'item-src').focus()
    key(byId(container, 'item-src'), 'ArrowLeft')
    await settle()
    expect(expandedChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    expect(byId(container, 'item-src').getAttribute('aria-expanded')).toBe('false')
    key(byId(container, 'item-src'), 'ArrowRight')
    await settle()
    expect(byId(container, 'item-src').getAttribute('aria-expanded')).toBe('true')
    key(byId(container, 'item-src'), 'ArrowRight')
    await settle()
    expect(document.activeElement).toBe(byId(container, 'item-button'))
  })

  it('follows a v-model:expanded and keeps a controlled expanded list the parent holds', async () => {
    const expanded = ref<string[]>(['src'])
    const container = mount(() =>
      tree({
        expanded: expanded.value,
        'onUpdate:expanded': (next: string[]) => (expanded.value = next),
      }),
    )
    await settle()
    expect(byId(container, 'item-src').getAttribute('aria-expanded')).toBe('true')
    byId(container, 'toggle-src').click()
    await settle()
    expect(expanded.value).toEqual([])
    expanded.value = ['src', 'forms']
    await settle()
    expect(byId(container, 'item-forms').getAttribute('aria-expanded')).toBe('true')
    const held = mount(() => tree({ expanded: [], onExpandedChange: () => {} }))
    await settle()
    byId(held, 'toggle-src').click()
    await settle()
    expect(byId(held, 'item-src').getAttribute('aria-expanded')).toBe('false')
  })

  it('selects on a press: valueChange then update:value with the item, and the selected state', async () => {
    const valueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      tree({ defaultExpanded: ['src'], onValueChange: valueChange, 'onUpdate:value': model }),
    )
    await settle()
    byId(container, 'content-button').click()
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toBe('button')
    expect(valueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(valueChange.mock.calls[0][1].item).toBe('button')
    expect(model.mock.calls).toEqual([['button']])
    expect(byId(container, 'item-button').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'item-button').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'indicator-button')).not.toBeNull()
    expect(byId(container, 'indicator-button').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'indicator-forms')).toBeNull()
    byId(container, 'item-forms').focus()
    key(byId(container, 'item-forms'), 'Enter')
    await settle()
    expect(valueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    expect(byId(container, 'item-forms').getAttribute('aria-selected')).toBe('true')
  })

  it('checks descendants with cascade and shows the mixed state of a parent', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      tree({
        multiple: true,
        cascade: true,
        defaultExpanded: ['src', 'forms'],
        onValueChange: valueChange,
      }),
    )
    await settle()
    expect(byId(container, 'root').hasAttribute('data-cascade')).toBe(true)
    expect(byId(container, 'root').getAttribute('aria-multiselectable')).toBe('true')
    byId(container, 'content-field').click()
    await settle()
    expect(byId(container, 'item-field').getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'item-forms').getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'item-src').getAttribute('aria-checked')).toBe('mixed')
    expect(byId(container, 'item-src').hasAttribute('data-indeterminate')).toBe(true)
    expect(byId(container, 'item-field').getAttribute('aria-selected')).toBeNull()
    expect(valueChange.mock.calls.at(-1)![1].changed.checked).toContain('field')
  })

  it('selects several items with multiple, follows a v-model:value and refuses a canceled change', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      tree({ multiple: true, defaultExpanded: ['src'], onValueChange: valueChange }),
    )
    await settle()
    byId(container, 'content-readme').click()
    byId(container, 'content-button').click()
    await settle()
    expect(valueChange.mock.calls.map((call) => call[0])).toEqual(
      [['readme'], ['readme', 'button']].map((v) => expect.arrayContaining(v)),
    )

    const value = ref<string | null>('readme')
    const model = mount(() =>
      tree({ value: value.value, 'onUpdate:value': (next: string) => (value.value = next) }),
    )
    await settle()
    expect(byId(model, 'item-readme').getAttribute('aria-selected')).toBe('true')
    byId(model, 'content-src').click()
    await settle()
    expect(value.value).toBe('src')

    const canceled = mount(() =>
      tree({ onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel() }),
    )
    await settle()
    byId(canceled, 'content-readme').click()
    await settle()
    expect(byId(canceled, 'item-readme').getAttribute('aria-selected')).toBe('false')
  })

  it('does not select with selectable false or readOnly, and an item takes its own selectable', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      tree({ selectable: false, onValueChange: valueChange }, { readme: { selectable: true } }),
    )
    await settle()
    expect(byId(container, 'item-src').getAttribute('aria-selected')).toBeNull()
    byId(container, 'content-readme').click()
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    const readOnly = mount(() => tree({ readOnly: true, onValueChange: valueChange }))
    await settle()
    expect(byId(readOnly, 'root').hasAttribute('data-readonly')).toBe(true)
    byId(readOnly, 'content-readme').click()
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
  })

  it('makes one item the tab stop and moves focus with Down, End and Home, and a disabled item stays', async () => {
    const container = mount(() =>
      tree({ defaultExpanded: ['src'] }, { button: { disabled: true } }),
    )
    await settle()
    const stops = [...container.querySelectorAll('[role="treeitem"]')].filter(
      (element) => element.getAttribute('tabindex') === '0',
    )
    expect(stops).toHaveLength(1)
    expect(byId(container, 'item-button').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'item-button').hasAttribute('data-disabled')).toBe(true)
    const first = byId(container, 'item-src')
    first.focus()
    key(first, 'End')
    await settle()
    expect(document.activeElement).toBe(byId(container, 'item-readme'))
    key(byId(container, 'item-readme'), 'Home')
    await settle()
    expect(document.activeElement).toBe(first)
    expect(first.hasAttribute('data-highlighted')).toBe(true)
  })

  it('loads the children of an expandable item once and announces them', async () => {
    const loadChildren = vi.fn(async () => [{ value: 'child', label: 'child' }])
    const container = mount(() =>
      h(Tree.Root, { 'aria-label': 'x', loadChildren }, () =>
        h(Tree.Item, { value: 'lazy', expandable: true, 'data-testid': 'item-lazy' }, () => [
          h(Tree.ItemContent, null, () => [
            h(Tree.ItemToggle, { 'data-testid': 'toggle' }),
            h(Tree.ItemText, null, () => 'lazy'),
          ]),
        ]),
      ),
    )
    await settle()
    expect(byId(container, 'toggle')).not.toBeNull()
    byId(container, 'toggle').click()
    await settle()
    expect(loadChildren).toHaveBeenCalledTimes(1)
    expect(loadChildren.mock.calls[0][0]).toBe('lazy')
    expect(byId(container, 'item-lazy').getAttribute('aria-expanded')).toBe('true')
  })

  it('reports the focused item with highlightChange and takes highlightedValue', async () => {
    const highlighted = vi.fn()
    const container = mount(() => tree({ onHighlightChange: highlighted }))
    await settle()
    byId(container, 'item-readme').focus()
    await settle()
    expect(highlighted.mock.calls.at(-1)![0]).toBe('readme')
    byId(container, 'item-readme').blur()
    await settle()
    expect(highlighted.mock.calls.at(-1)![0]).toBeNull()
  })

  it('submits the value with name, form and itemToStringValue, one input per entry with multiple', async () => {
    const container = mount(() =>
      tree({
        name: 'file',
        form: 'f',
        multiple: true,
        defaultValue: ['readme', 'src'],
        itemToStringValue: (value: string) => value.toUpperCase(),
      }),
    )
    await settle()
    const inputs = [
      ...container.querySelectorAll('input[type="hidden"][name="file"]'),
    ] as HTMLInputElement[]
    expect(inputs.map((input) => input.value)).toEqual(['README', 'SRC'])
    expect(inputs.every((input) => input.getAttribute('form') === 'f')).toBe(true)
    const required = mount(() => tree({ name: 'file', required: true }))
    await settle()
    expect(byId(required, 'root').hasAttribute('data-required')).toBe(true)
    expect(byId(required, 'root').getAttribute('aria-required')).toBe('true')
  })

  it('names the tree with the Field label and reports the Field state', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'file' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Files'),
        h(Tree.Root, { 'data-testid': 'root', defaultValue: 'readme' }, () => node(NODES[1])),
      ]),
    )
    await settle()
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toBe(
      byId(container, 'label').id,
    )
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(true)
    byId(container, 'item-readme').focus()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-focused')).toBe(true)
  })

  it('shows the Empty part and sets data-empty while there are no items', async () => {
    const nodes = ref<Node[]>([NODES[1]])
    const container = mount(() => tree({}, {}, nodes.value))
    await settle()
    expect(byId(container, 'empty')).toBeNull()
    nodes.value = []
    await settle()
    expect(byId(container, 'empty').textContent).toBe('No files')
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
  })

  it('marks the current item with aria-current, takes a label for typeahead and an item `disabled`', async () => {
    const container = mount(() =>
      tree({}, { readme: { active: true, label: 'Documentation' }, src: { disabled: true } }),
    )
    await settle()
    expect(byId(container, 'item-readme').getAttribute('aria-current')).toBe('page')
    expect(byId(container, 'item-readme').hasAttribute('data-active')).toBe(true)
    expect(byId(container, 'item-src').getAttribute('aria-disabled')).toBe('true')
    byId(container, 'item-src').focus()
    key(byId(container, 'item-src'), 'd')
    await settle()
    expect(document.activeElement).toBe(byId(container, 'item-readme'))
  })

  it('takes class, className, style and render on the parts', async () => {
    const container = mount(() =>
      h(
        Tree.Root,
        {
          'aria-label': 'x',
          'data-testid': 'root',
          class: 'own',
          style: { color: 'red' },
          orientation: 'horizontal',
        },
        () =>
          h(
            Tree.Item,
            { value: 'a', 'data-testid': 'item', className: 'item-class', render: h('section') },
            () =>
              h(Tree.ItemContent, null, () =>
                h(Tree.ItemText, { render: h('b'), 'data-testid': 'text' }),
              ),
          ),
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.classList.contains('own')).toBe(true)
    expect(root.style.color).toBe('red')
    expect(root.getAttribute('aria-orientation')).toBe('horizontal')
    expect(byId(container, 'item').tagName).toBe('SECTION')
    expect(byId(container, 'item').classList.contains('item-class')).toBe(true)
    expect(byId(container, 'text').tagName).toBe('B')
  })

  it('takes items, getItemChildren and virtualized for rows that are not all mounted', async () => {
    const items = [{ value: 'a', children: [{ value: 'a1' }] }, { value: 'b' }]
    const container = mount(() =>
      h(
        Tree.Root,
        {
          'aria-label': 'x',
          virtualized: true,
          items,
          getItemChildren: (item: { children?: unknown[] }) => item.children,
          'data-testid': 'root',
        },
        () => [
          h(Tree.Item, { value: 'a', index: 0, 'data-testid': 'item-a' }),
          h(Tree.Item, { value: 'b', index: 1, 'data-testid': 'item-b' }),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'item-a').getAttribute('aria-posinset')).toBe('1')
  })

  it('throws for a part outside a Root or outside an Item', async () => {
    expect(() => mount(() => h(Tree.Item, { value: 'a' }))).toThrow(/TreeRootContext is missing/)
    clearLogs()
    expect(() => mount(() => h(Tree.Root, { 'aria-label': 'x' }, () => h(Tree.ItemText)))).toThrow(
      /TreeItemContext is missing/,
    )
    clearLogs()
  })

  it('warns for a Group outside an Item and while nothing names the tree', async () => {
    mount(() => h(Tree.Root, null, () => [h(Tree.Group), h(Tree.Item, { value: 'a' })]))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(logged()).toMatch(/Tree/)
    clearLogs()
  })

  it('renders on the server and hydrates without logging', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="tree"')
    expect(html).toContain('name="file"')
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
    expect(container.querySelectorAll('[role="treeitem"]').length).toBeGreaterThanOrEqual(4)
  })
})
