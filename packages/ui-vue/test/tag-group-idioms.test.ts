import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TagGroup } from '../src/tag-group'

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
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}

const NAMES: Record<string, string> = { a: 'Alpha', b: 'Beta', c: 'Gamma' }

const tag = (value: string, props: Record<string, unknown> = {}, remove = false) =>
  h(TagGroup.Tag, { key: value, value, 'data-testid': `tag-${value}`, ...props }, () => [
    h(TagGroup.TagContent, { 'data-testid': `content-${value}` }, () => [
      h(TagGroup.TagText, { 'data-testid': `text-${value}` }, () => NAMES[value] ?? value),
      remove ? h(TagGroup.TagRemove, { 'data-testid': `remove-${value}` }, () => 'x') : null,
    ]),
  ])

const group = (
  props: Record<string, unknown> = {},
  values: string[] = ['a', 'b', 'c'],
  options: { remove?: boolean; tagProps?: Record<string, Record<string, unknown>> } = {},
) =>
  h(
    TagGroup.Root,
    { 'aria-label': 'Filters', 'data-testid': 'root', ...props },
    {
      default: () => [
        ...values.map((value) => tag(value, options.tagProps?.[value], options.remove)),
        h(TagGroup.Empty, { 'data-testid': 'empty' }, () => 'No filters'),
      ],
    },
  )

const serverRender = () =>
  h('div', [
    h(
      TagGroup.Root,
      { 'aria-label': 'Filters', 'data-testid': 'root', selectable: true, defaultValue: 'b' },
      () => [tag('a'), tag('b'), tag('c')],
    ),
  ])

describe('TagGroup: the idioms of the Tag Group before the primitive', () => {
  it('renders a grid of rows with one gridcell each, named by their text, and the status region after', async () => {
    const container = mount(() => group())
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.getAttribute('aria-label')).toBe('Filters')
    expect(root.hasAttribute('data-empty')).toBe(false)
    const row = byId(container, 'tag-a')
    expect(row.tagName).toBe('DIV')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.children).toHaveLength(1)
    expect(row.firstElementChild!.getAttribute('role')).toBe('gridcell')
    const text = byId(container, 'text-a')
    expect(text.tagName).toBe('SPAN')
    expect(text.textContent).toBe('Alpha')
    expect(text.id).toMatch(/^base-ui-/)
    expect(row.getAttribute('aria-labelledby')).toBe(text.id)
    expect(row.id).toMatch(/^base-ui-/)
    expect(row.getAttribute('aria-selected')).toBeNull()
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(byId(container, 'empty')).toBeNull()
  })

  it('exposes the root element as $el', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(TagGroup.Root, { ref: root, 'aria-label': 'x', 'data-testid': 'root' }, () => [tag('a')]),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
  })

  it('exposes a tag element as $el', async () => {
    const tagRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(TagGroup.Root, { 'aria-label': 'x' }, () => [
        h(TagGroup.Tag, { ref: tagRef, value: 'a', 'data-testid': 'tag-a' }, () => [
          h(TagGroup.TagContent, null, () => h(TagGroup.TagText)),
        ]),
      ]),
    )
    await settle()
    expect(tagRef.value!.$el).toBe(byId(container, 'tag-a'))
  })

  it('renders String(value) in a TagText without children, and a label names the tag', async () => {
    const container = mount(() =>
      h(TagGroup.Root, { 'aria-label': 'x' }, () => [
        h(TagGroup.Tag, { value: 'plain', 'data-testid': 'tag' }, () => [
          h(TagGroup.TagContent, null, () => h(TagGroup.TagText, { 'data-testid': 'text' })),
        ]),
      ]),
    )
    await settle()
    expect(byId(container, 'text').textContent).toBe('plain')
  })

  it('makes the first enabled tag the only tab stop and the roving focus follows the arrow keys', async () => {
    const container = mount(() =>
      group({}, ['a', 'b', 'c'], { tagProps: { a: { disabled: true } } }),
    )
    await settle()
    expect(byId(container, 'tag-a').getAttribute('tabindex')).toBe('-1')
    expect(byId(container, 'tag-b').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'tag-c').getAttribute('tabindex')).toBe('-1')
    expect(byId(container, 'tag-a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'tag-a').hasAttribute('data-disabled')).toBe(true)
    byId(container, 'tag-b').focus()
    key(byId(container, 'tag-b'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'tag-c'))
    await settle()
    expect(byId(container, 'tag-c').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'tag-b').getAttribute('tabindex')).toBe('-1')
    expect(byId(container, 'tag-c').hasAttribute('data-highlighted')).toBe(true)
  })

  it('sets the state attributes on the Root and the tag parts', async () => {
    const container = mount(() =>
      group({ selectable: true, multiple: true, disabled: true, defaultValue: ['a'] }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'tag-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'content-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'text-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'tag-b').hasAttribute('data-selected')).toBe(false)
    expect(byId(container, 'tag-a').hasAttribute('data-removable')).toBe(true)
    expect(byId(container, 'tag-a').getAttribute('tabindex')).toBeNull()
  })

  it('selects on a press: valueChange then update:value, with the pointer reason', async () => {
    const valueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      group({ selectable: true, onValueChange: valueChange, 'onUpdate:value': model }),
    )
    await settle()
    byId(container, 'tag-b').click()
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toBe('b')
    expect(valueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(model.mock.calls).toEqual([['b']])
    expect(byId(container, 'tag-b').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'tag-a').getAttribute('aria-selected')).toBe('false')
    byId(container, 'tag-c').focus()
    key(byId(container, 'tag-c'), ' ')
    await settle()
    expect(valueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    expect(byId(container, 'tag-c').getAttribute('aria-selected')).toBe('true')
  })

  it('selects several tags with multiple, in an array', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      group({ selectable: true, multiple: true, onValueChange: valueChange }),
    )
    await settle()
    byId(container, 'tag-a').click()
    byId(container, 'tag-c').click()
    await settle()
    expect(valueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])
  })

  it('follows a v-model:value the parent writes and keeps a controlled value the parent holds', async () => {
    const value = ref<string | null>('a')
    const container = mount(() =>
      group({
        selectable: true,
        value: value.value,
        'onUpdate:value': (next: string) => (value.value = next),
      }),
    )
    await settle()
    expect(byId(container, 'tag-a').getAttribute('aria-selected')).toBe('true')
    byId(container, 'tag-b').click()
    await settle()
    expect(value.value).toBe('b')
    expect(byId(container, 'tag-b').getAttribute('aria-selected')).toBe('true')

    const held = mount(() => group({ selectable: true, value: 'a', onValueChange: () => {} }))
    await settle()
    byId(held, 'tag-c').click()
    await settle()
    expect(byId(held, 'tag-a').getAttribute('aria-selected')).toBe('true')
    expect(byId(held, 'tag-c').getAttribute('aria-selected')).toBe('false')
  })

  it('refuses a selection the handler cancels', async () => {
    const container = mount(() =>
      group({
        selectable: true,
        onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    byId(container, 'tag-b').click()
    await settle()
    expect(byId(container, 'tag-b').getAttribute('aria-selected')).toBe('false')
  })

  it('compares object values with isItemEqualToValue', async () => {
    const values = [{ id: 1 }, { id: 2 }]
    const container = mount(() =>
      h(
        TagGroup.Root,
        {
          'aria-label': 'x',
          selectable: true,
          value: { id: 2 },
          isItemEqualToValue: (item: { id: number }, selected: { id: number }) =>
            item.id === selected.id,
        },
        () =>
          values.map((value) =>
            h(TagGroup.Tag, { key: value.id, value, 'data-testid': `tag-${value.id}` }, () =>
              h(TagGroup.TagContent, null, () => h(TagGroup.TagText, null, () => `n${value.id}`)),
            ),
          ),
      ),
    )
    await settle()
    expect(byId(container, 'tag-1').getAttribute('aria-selected')).toBe('false')
    expect(byId(container, 'tag-2').getAttribute('aria-selected')).toBe('true')
  })

  it('removes through the remove listener: a press, a key, with the values and the reason', async () => {
    const tags = ref(['a', 'b', 'c'])
    const remove = vi.fn((values: string[]) => {
      tags.value = tags.value.filter((value) => !values.includes(value))
    })
    const container = mount(() =>
      h(TagGroup.Root, { 'aria-label': 'Filters', 'data-testid': 'root', onRemove: remove }, () =>
        tags.value.map((value) => tag(value, {}, true)),
      ),
    )
    await settle()
    expect(byId(container, 'remove-b').getAttribute('aria-disabled')).toBeNull()
    expect(byId(container, 'remove-b').getAttribute('aria-label')).toBe('Remove')
    expect(byId(container, 'remove-b').getAttribute('aria-labelledby')).toBe(
      `${byId(container, 'remove-b').id} ${byId(container, 'text-b').id}`,
    )
    byId(container, 'remove-b').click()
    await settle()
    expect(remove.mock.calls[0][0]).toEqual(['b'])
    expect(remove.mock.calls[0][1].reason).toBe('chip-remove-press')
    expect(byId(container, 'tag-b')).toBeNull()
    byId(container, 'tag-c').focus()
    key(byId(container, 'tag-c'), 'Delete')
    await settle()
    expect(remove.mock.calls[1][0]).toEqual(['c'])
    expect(remove.mock.calls[1][1].reason).toBe('keyboard')
    expect(document.activeElement).toBe(byId(container, 'tag-a'))
  })

  it('shows the Empty part and a group role once the last tag is removed, focus on the Root', async () => {
    const tags = ref(['a'])
    const container = mount(() =>
      h(
        TagGroup.Root,
        {
          'aria-label': 'Filters',
          'data-testid': 'root',
          onRemove: () => (tags.value = []),
        },
        () => [
          ...tags.value.map((value) => tag(value, {}, true)),
          h(TagGroup.Empty, { 'data-testid': 'empty' }, () => 'No filters'),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'empty')).toBeNull()
    byId(container, 'remove-a').focus()
    byId(container, 'remove-a').click()
    await settle()
    const root = byId(container, 'root')
    expect(byId(container, 'empty').textContent).toBe('No filters')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(root)
  })

  it('disables a TagRemove and removes nothing without a remove listener, and warns once mounted', async () => {
    const container = mount(() => group({}, ['a', 'b'], { remove: true }))
    await settle()
    const button = byId(container, 'remove-a')
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.hasAttribute('data-disabled')).toBe(true)
    button.click()
    await settle()
    expect(byId(container, 'tag-a')).not.toBeNull()
    expect(logged()).toContain('onRemove')
    clearLogs()
  })

  it('calls the action listener of a tag on Enter, and not on a disabled tag', async () => {
    const action = vi.fn()
    const container = mount(() =>
      group({}, ['a', 'b'], {
        tagProps: { a: { onAction: action }, b: { onAction: action, disabled: true } },
      }),
    )
    await settle()
    byId(container, 'tag-a').focus()
    key(byId(container, 'tag-a'), 'Enter')
    expect(action).toHaveBeenCalledTimes(1)
    byId(container, 'tag-b').focus()
    key(byId(container, 'tag-b'), 'Enter')
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('reports a move through itemMove, with the move pending in between', async () => {
    const itemMove = vi.fn()
    const container = mount(() => group({ allowMove: true, onItemMove: itemMove }))
    await settle()
    expect(byId(container, 'tag-a').getAttribute('draggable')).toBe('true')
    byId(container, 'tag-a').focus()
    key(byId(container, 'tag-a'), 'x', { ctrlKey: true })
    await settle()
    expect(byId(container, 'tag-a').hasAttribute('data-moving')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-moving')).toBe(true)
    byId(container, 'tag-c').focus()
    key(byId(container, 'tag-c'), 'v', { ctrlKey: true })
    await settle()
    expect(itemMove).toHaveBeenCalledTimes(1)
    expect(itemMove.mock.calls[0][0]).toMatchObject({ items: ['a'], target: 'c' })
    expect(itemMove.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('announces a removal and takes the status texts from labels', async () => {
    const tags = ref(['a', 'b'])
    const container = mount(() =>
      h(
        TagGroup.Root,
        {
          'aria-label': 'Filters',
          'data-testid': 'root',
          labels: { remove: 'Delete', removed: '{name} gone' },
          onRemove: (values: string[]) =>
            (tags.value = tags.value.filter((v) => !values.includes(v))),
        },
        () => tags.value.map((value) => tag(value, {}, true)),
      ),
    )
    await settle()
    expect(byId(container, 'remove-a').getAttribute('aria-label')).toBe('Delete')
    byId(container, 'remove-a').click()
    await settle()
    const status = byId(container, 'root').nextElementSibling as HTMLElement
    expect((status.textContent ?? '').replace(/⁠/g, '')).toBe('Alpha gone')
  })

  it('passes class and attributes through and takes className, style and render', async () => {
    const container = mount(() =>
      h(
        TagGroup.Root,
        {
          'aria-label': 'x',
          'data-testid': 'root',
          class: 'root',
          selectable: true,
          style: { color: 'red' },
        },
        () => [
          h(
            TagGroup.Tag,
            {
              value: 'a',
              'data-testid': 'tag',
              className: (state: { selected: boolean }) => (state.selected ? 'on' : 'off'),
              render: (props: Record<string, unknown>, state: { selected: boolean }) =>
                h('section', { ...props, 'data-selected-state': String(state.selected) }),
            },
            () => h(TagGroup.TagContent, { class: 'content' }, () => h(TagGroup.TagText)),
          ),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.classList.contains('root')).toBe(true)
    expect(root.style.color).toBe('red')
    const row = byId(container, 'tag')
    expect(row.tagName).toBe('SECTION')
    expect(row.getAttribute('data-selected-state')).toBe('false')
    expect(row.classList.contains('off')).toBe(true)
    expect(row.getAttribute('role')).toBe('row')
    expect(row.querySelector('.content')!.getAttribute('role')).toBe('gridcell')
    byId(container, 'tag').click()
    await settle()
    expect(byId(container, 'tag').getAttribute('data-selected-state')).toBe('true')
    expect(byId(container, 'tag').classList.contains('on')).toBe(true)
  })

  it('follows a tag added and removed by the parent, and the tab stop moves with it', async () => {
    const tags = ref(['a', 'b'])
    const container = mount(() =>
      h(TagGroup.Root, { 'aria-label': 'x' }, () => tags.value.map((value) => tag(value))),
    )
    await settle()
    expect(byId(container, 'tag-a').getAttribute('tabindex')).toBe('0')
    tags.value = ['b', 'c']
    await settle()
    expect(byId(container, 'tag-a')).toBeNull()
    expect(byId(container, 'tag-b').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'tag-c').getAttribute('tabindex')).toBe('-1')
  })

  it('throws for a part outside a Root', async () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(TagGroup.Empty) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('TagGroupRootContext is missing')
    clearLogs()
  })

  it('warns once mounted for a tag part outside a Tag and for a Root with no name', async () => {
    const container = mount(() =>
      h(TagGroup.Root, { 'data-testid': 'root' }, () => [
        h(TagGroup.TagContent, { 'data-testid': 'lone' }, () => 'x'),
      ]),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(byId(container, 'lone')).not.toBeNull()
    expect(logged()).toContain('must be placed within <TagGroup.Tag>')
    expect(logged()).toContain('no accessible name')
    clearLogs()
  })

  it('warns for two tags with equal values', async () => {
    mount(() => group({}, ['a', 'a']))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(logged()).toContain('equal values')
    clearLogs()
  })

  it('renders on the server with the first enabled tag as the tab stop and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="status"')
    expect(html).toContain('role="grid"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'tag-b').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'tag-b').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'tag-a').getAttribute('tabindex')).toBe('-1')
    byId(container, 'tag-c').click()
    await settle()
    expect(byId(container, 'tag-c').getAttribute('aria-selected')).toBe('true')
  })
})
