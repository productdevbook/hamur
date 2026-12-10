import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { TransferList } from '../src/transfer-list'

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
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }))
  await settle()
}
const type = async (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')

const NAMES: Record<string, string> = { a: 'Alpha', b: 'Beta', c: 'Gamma', d: 'Delta' }
const ITEMS = ['a', 'b', 'c', 'd']
const itemToStringLabel = (item: string) => NAMES[item]

const side = (name: 'source' | 'target', label: string, listProps: Record<string, unknown> = {}) =>
  h(name === 'source' ? TransferList.Source : TransferList.Target, { 'data-testid': name }, () => [
    h(TransferList.Label, { 'data-testid': `label-${name}` }, () => label),
    h(TransferList.Filter, { 'aria-label': `Filter ${name}`, 'data-testid': `filter-${name}` }),
    h(
      TransferList.List,
      { 'data-testid': `list-${name}`, ...listProps },
      (item: string, index: number) =>
        h(TransferList.Item, { key: item, value: item, 'data-testid': `item-${item}` }, () => [
          h(TransferList.ItemText, { 'data-testid': `text-${item}` }, () => NAMES[item]),
          h(TransferList.ItemIndicator, { 'data-testid': `indicator-${item}` }, () => 'x'),
          h('i', { 'data-testid': `index-${item}` }, String(index)),
        ]),
    ),
    h(TransferList.Empty, { 'data-testid': `empty-${name}` }, () => 'Nothing'),
  ])

const transfer = (
  props: Record<string, unknown> = {},
  sourceProps: Record<string, unknown> = {},
  targetProps: Record<string, unknown> = {},
) =>
  h(
    TransferList.Root,
    {
      items: ITEMS,
      itemToStringLabel,
      'aria-label': 'Letters',
      'data-testid': 'root',
      ...props,
    },
    () => [
      side('source', 'Available', sourceProps),
      h(TransferList.Action, { action: 'moveToTarget', 'data-testid': 'to-target' }, () => 'Add'),
      h(
        TransferList.Action,
        { action: 'moveToSource', 'data-testid': 'to-source' },
        () => 'Remove',
      ),
      h(TransferList.Action, { action: 'moveAllToTarget', 'data-testid': 'all-target' }),
      h(TransferList.Action, { action: 'moveUp', 'data-testid': 'up' }, () => 'Up'),
      side('target', 'Chosen', targetProps),
    ],
  )

const ids = (element: Element) =>
  [...element.querySelectorAll('[role="option"]')].map((option) =>
    option.getAttribute('data-testid'),
  )

const serverRender = () =>
  h('div', [transfer({ defaultValue: ['b'], name: 'letters', reorderable: true })])

describe('TransferList: the idioms of the Transfer List before the primitive', () => {
  it('renders the roles, ids and attributes of every part, with the status region last in the Root', async () => {
    const container = mount(() => transfer({ defaultValue: ['b'] }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Letters')
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const status = root.lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(root.querySelector('input[aria-hidden="true"][tabindex="-1"]')).not.toBeNull()

    const source = byId(container, 'source')
    const target = byId(container, 'target')
    expect(source.tagName).toBe('DIV')
    expect(source.getAttribute('data-side')).toBe('source')
    expect(target.getAttribute('data-side')).toBe('target')
    expect(source.hasAttribute('data-empty')).toBe(false)
    expect(source.hasAttribute('data-filtered')).toBe(false)

    const label = byId(container, 'label-source')
    expect(label.id).toMatch(/^base-ui-/)
    expect(label.getAttribute('data-side')).toBe('source')
    const sourceList = byId(container, 'list-source')
    expect(sourceList.getAttribute('role')).toBe('listbox')
    expect(sourceList.getAttribute('aria-multiselectable')).toBe('true')
    expect(sourceList.getAttribute('aria-orientation')).toBe('vertical')
    expect(sourceList.getAttribute('aria-labelledby')).toBe(label.id)
    expect(sourceList.getAttribute('data-side')).toBe('source')
    expect(sourceList.hasAttribute('data-multiple')).toBe(true)
    expect(sourceList.hasAttribute('data-empty')).toBe(false)
    expect(sourceList.id).toMatch(/^base-ui-/)
    expect(ids(sourceList)).toEqual(['item-a', 'item-c', 'item-d'])
    expect(ids(byId(container, 'list-target'))).toEqual(['item-b'])

    const filter = byId(container, 'filter-source') as HTMLInputElement
    expect(filter.tagName).toBe('INPUT')
    expect(filter.type).toBe('search')
    expect(filter.getAttribute('autocomplete')).toBe('off')
    expect(filter.getAttribute('aria-controls')).toBe(sourceList.id)
    expect(filter.getAttribute('data-side')).toBe('source')
    expect(filter.id).toMatch(/^base-ui-/)

    const first = byId(container, 'item-a')
    expect(first.getAttribute('role')).toBe('option')
    expect(first.getAttribute('aria-selected')).toBe('false')
    expect(first.getAttribute('data-side')).toBe('source')
    expect(first.hasAttribute('data-selected')).toBe(false)
    expect(byId(container, 'text-a').tagName).toBe('DIV')
    expect(byId(container, 'indicator-a')).toBeNull()
    expect(byId(container, 'index-c').textContent).toBe('1')
    expect(byId(container, 'empty-source')).toBeNull()
  })

  it('exposes the Root, a List and an Item as $el and the Filter input as inputRef', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const listRef = ref<{ $el: Element } | null>(null)
    const itemRef = ref<{ $el: Element } | null>(null)
    const filterRef = ref<{ $el: Element; inputRef: { current: Element | null } } | null>(null)
    const container = mount(() =>
      h(
        TransferList.Root,
        { ref: rootRef, items: ITEMS, 'aria-label': 'x', 'data-testid': 'root' },
        () =>
          h(TransferList.Source, null, () => [
            h(TransferList.Filter, {
              ref: filterRef,
              'aria-label': 'Filter',
              'data-testid': 'filter',
            }),
            h(
              TransferList.List,
              { ref: listRef, 'aria-label': 'List', 'data-testid': 'list' },
              () => h(TransferList.Item, { ref: itemRef, value: 'a', 'data-testid': 'item' }),
            ),
            h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
          ]),
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
    expect(listRef.value!.$el).toBe(byId(container, 'list'))
    expect(itemRef.value!.$el).toBe(byId(container, 'item'))
    expect(filterRef.value!.inputRef.current).toBe(byId(container, 'filter'))
  })

  it('moves the selected items with an Action: valueChange with its details, then update:value', async () => {
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    const container = mount(() =>
      transfer({ onValueChange, 'onUpdate:value': onUpdate, name: 'letters' }),
    )
    await settle()
    const toTarget = byId(container, 'to-target')
    expect(toTarget.getAttribute('aria-disabled')).toBe('true')
    expect(toTarget.hasAttribute('data-disabled')).toBe(true)
    expect(toTarget.getAttribute('data-action')).toBe('moveToTarget')
    expect(toTarget.getAttribute('type')).toBe('button')
    await press(byId(container, 'item-a'))
    expect(byId(container, 'item-a').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'item-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'indicator-a').textContent).toBe('x')
    expect(toTarget.getAttribute('aria-disabled')).not.toBe('true')
    await press(byId(container, 'item-c'))
    await press(toTarget)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['a', 'c'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onValueChange.mock.calls[0][1].action).toBe('moveToTarget')
    expect(onValueChange.mock.calls[0][1].from).toBe('source')
    expect(onValueChange.mock.calls[0][1].to).toBe('target')
    expect(onUpdate).toHaveBeenCalledWith(['a', 'c'])
    expect(ids(byId(container, 'list-target'))).toEqual(['item-a', 'item-c'])
    expect(ids(byId(container, 'list-source'))).toEqual(['item-b', 'item-d'])
    const entries = [
      ...container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="letters"]'),
    ]
    expect(entries.map((entry) => [entry.name, entry.value])).toEqual([
      ['letters', 'a'],
      ['letters', 'c'],
    ])
    expect(byId(container, 'indicator-a')).toBeNull()
  })

  it('follows a controlled value the parent holds and refuses a canceled change', async () => {
    const value = ref<string[]>(['a'])
    const container = mount(() =>
      transfer({
        value: value.value,
        onValueChange: (next: string[]) => {
          value.value = next
        },
      }),
    )
    await settle()
    expect(ids(byId(container, 'list-target'))).toEqual(['item-a'])
    await press(byId(container, 'item-b'))
    await press(byId(container, 'to-target'))
    expect(value.value).toEqual(['a', 'b'])
    expect(ids(byId(container, 'list-target'))).toEqual(['item-a', 'item-b'])
    value.value = ['d']
    await settle()
    expect(ids(byId(container, 'list-target'))).toEqual(['item-d'])

    const canceled = mount(() =>
      transfer({ onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel() }),
    )
    await settle()
    await press(byId(canceled, 'item-a'))
    await press(byId(canceled, 'to-target'))
    expect(ids(byId(canceled, 'list-target'))).toEqual([])
    expect(ids(byId(canceled, 'list-source'))).toEqual(['item-a', 'item-b', 'item-c', 'item-d'])
  })

  it('moves every shown item and moves back, through actionsRef too', async () => {
    const actionsRef = { current: null as { move(action: string): boolean } | null }
    const container = mount(() => transfer({ actionsRef, defaultValue: ['d'] }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    await press(byId(container, 'all-target'))
    expect(ids(byId(container, 'list-target'))).toEqual(['item-d', 'item-a', 'item-b', 'item-c'])
    expect(byId(container, 'all-target').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'source').hasAttribute('data-empty')).toBe(true)
    expect(byId(container, 'list-source').hasAttribute('data-empty')).toBe(true)
    expect(byId(container, 'list-source').getAttribute('tabindex')).toBe('0')
    const empty = byId(container, 'empty-source')
    expect(empty.id).toMatch(/^base-ui-/)
    expect(byId(container, 'list-source').getAttribute('aria-describedby')).toBe(empty.id)
    expect(actionsRef.current!.move('moveToSource')).toBe(false)
    await press(byId(container, 'item-b'))
    expect(actionsRef.current!.move('moveToSource')).toBe(true)
    await settle()
    expect(ids(byId(container, 'list-source'))).toEqual(['item-b'])
    await vi.waitFor(() => expect(byId(container, 'empty-source')).toBeNull())
  })

  it('filters a side as the user types: valueChange with input-change, Escape clears, and the model', async () => {
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    const container = mount(() =>
      h(TransferList.Root, { items: ITEMS, itemToStringLabel, 'aria-label': 'x' }, () => [
        h(TransferList.Source, { 'data-testid': 'source' }, () => [
          h(TransferList.Filter, {
            'aria-label': 'Filter',
            'data-testid': 'filter',
            onValueChange,
            'onUpdate:value': onUpdate,
          }),
          h(TransferList.List, { 'aria-label': 'List', 'data-testid': 'list' }, (item: string) =>
            h(TransferList.Item, { key: item, value: item, 'data-testid': `item-${item}` }),
          ),
          h(TransferList.Empty, { 'data-testid': 'empty' }, () => 'No match'),
        ]),
        h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
      ]),
    )
    await settle()
    const filter = byId(container, 'filter') as HTMLInputElement
    await type(filter, 'al')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('al')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(onUpdate).toHaveBeenCalledWith('al')
    expect(ids(byId(container, 'list'))).toEqual(['item-a'])
    expect(byId(container, 'source').hasAttribute('data-filtered')).toBe(true)
    expect(byId(container, 'list').hasAttribute('data-filtered')).toBe(true)
    expect(filter.hasAttribute('data-filtered')).toBe(true)
    expect(filter.value).toBe('al')
    await type(filter, 'zzz')
    expect(ids(byId(container, 'list'))).toEqual([])
    expect(byId(container, 'empty').hasAttribute('data-filtered')).toBe(true)
    expect(byId(container, 'list').getAttribute('aria-describedby')).toBe(
      byId(container, 'empty').id,
    )
    await key(filter, 'Escape')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
    expect(filter.value).toBe('')
    expect(ids(byId(container, 'list'))).toEqual(['item-a', 'item-b', 'item-c', 'item-d'])
    expect(filter.hasAttribute('data-filtered')).toBe(false)
  })

  it('takes a controlled and a default Filter query', async () => {
    const query = ref('be')
    const container = mount(() =>
      h(TransferList.Root, { items: ITEMS, itemToStringLabel, 'aria-label': 'x' }, () => [
        h(TransferList.Source, null, () => [
          h(TransferList.Filter, {
            'aria-label': 'Filter',
            'data-testid': 'filter',
            value: query.value,
            onValueChange: (next: string) => {
              query.value = next
            },
          }),
          h(TransferList.List, { 'aria-label': 'List', 'data-testid': 'list' }, (item: string) =>
            h(TransferList.Item, { key: item, value: item, 'data-testid': `item-${item}` }),
          ),
        ]),
        h(TransferList.Target, null, () => [
          h(TransferList.Filter, {
            'aria-label': 'Filter',
            'data-testid': 'filter-target',
            defaultValue: 'x',
          }),
          h(TransferList.List, { 'aria-label': 'List', 'data-testid': 'list-target' }, () => null),
        ]),
        h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
      ]),
    )
    await settle()
    expect(ids(byId(container, 'list'))).toEqual(['item-b'])
    expect((byId(container, 'filter') as HTMLInputElement).value).toBe('be')
    expect((byId(container, 'filter-target') as HTMLInputElement).value).toBe('x')
    await type(byId(container, 'filter') as HTMLInputElement, 'ga')
    expect(query.value).toBe('ga')
    expect(ids(byId(container, 'list'))).toEqual(['item-c'])
  })

  it('moves an item on a double click, unless moveOnDoubleClick is false, and with Enter', async () => {
    const container = mount(() => transfer())
    await settle()
    byId(container, 'item-b').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    expect(ids(byId(container, 'list-target'))).toEqual(['item-b'])
    await press(byId(container, 'item-c'))
    await key(byId(container, 'item-c'), 'Enter')
    expect(ids(byId(container, 'list-target'))).toEqual(['item-b', 'item-c'])
    await press(byId(container, 'item-b'))
    await key(byId(container, 'item-b'), 'Delete')
    expect(ids(byId(container, 'list-target'))).toEqual(['item-c'])

    const still = mount(() => transfer({ moveOnDoubleClick: false }))
    await settle()
    byId(still, 'item-a').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    expect(ids(byId(still, 'list-target'))).toEqual([])
  })

  it('reorders the chosen items with moveUp when reorderable', async () => {
    const container = mount(() => transfer({ defaultValue: ['a', 'b', 'c'], reorderable: true }))
    await settle()
    const up = byId(container, 'up')
    expect(up.getAttribute('aria-keyshortcuts')).toBeTruthy()
    await press(byId(container, 'item-c'))
    await press(up)
    expect(ids(byId(container, 'list-target'))).toEqual(['item-a', 'item-c', 'item-b'])
  })

  it('reports and follows a List selection: selectionChange, update:selection and defaultSelection', async () => {
    const onSelectionChange = vi.fn()
    const onUpdate = vi.fn()
    const container = mount(() =>
      transfer({}, { onSelectionChange, 'onUpdate:selection': onUpdate, defaultSelection: ['b'] }),
    )
    await settle()
    expect(byId(container, 'item-b').getAttribute('aria-selected')).toBe('true')
    await press(byId(container, 'item-a'))
    expect(onSelectionChange).toHaveBeenCalledTimes(1)
    expect(onSelectionChange.mock.calls[0][0]).toEqual(['b', 'a'])
    expect(onSelectionChange.mock.calls[0][1].reason).toBe('pointer')
    expect(onUpdate).toHaveBeenCalledWith(['b', 'a'])

    const held = ref<string[]>(['c'])
    const controlled = mount(() =>
      transfer(
        {},
        {
          selection: held.value,
          onSelectionChange: (next: string[]) => {
            held.value = next
          },
        },
      ),
    )
    await settle()
    expect(byId(controlled, 'item-c').getAttribute('aria-selected')).toBe('true')
    held.value = ['d']
    await settle()
    expect(byId(controlled, 'item-c').getAttribute('aria-selected')).toBe('false')
    expect(byId(controlled, 'item-d').getAttribute('aria-selected')).toBe('true')
  })

  it('moves the highlight with the arrow keys and reports highlightChange', async () => {
    const onHighlightChange = vi.fn()
    const container = mount(() => transfer({}, { onHighlightChange }))
    await settle()
    const first = byId(container, 'item-a')
    const tabbable = [...container.querySelectorAll('[role="option"]')].filter(
      (option) => option.getAttribute('tabindex') === '0',
    )
    expect(tabbable).toHaveLength(1)
    first.focus()
    await key(first, 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'item-b'))
    expect(onHighlightChange).toHaveBeenCalled()
    expect(onHighlightChange.mock.calls.at(-1)![0]).toBe('b')
    expect(byId(container, 'item-b').hasAttribute('data-highlighted')).toBe(true)
  })

  it('moves focus from the Filter to the first item with ArrowDown', async () => {
    const container = mount(() => transfer())
    await settle()
    const filter = byId(container, 'filter-source') as HTMLInputElement
    filter.focus()
    await key(filter, 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'item-a'))
  })

  it('disables the transfer list, an item and the actions, and a read-only one keeps its value', async () => {
    const container = mount(() => transfer({ disabled: true }))
    await settle()
    expect(byId(container, 'root').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'source').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'list-source').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'item-a').getAttribute('aria-disabled')).toBe('true')
    expect((byId(container, 'filter-source') as HTMLInputElement).disabled).toBe(true)
    expect(byId(container, 'to-target').getAttribute('aria-disabled')).toBe('true')

    const readOnly = mount(() => transfer({ readOnly: true, defaultValue: ['a'] }))
    await settle()
    expect(byId(readOnly, 'root').hasAttribute('data-readonly')).toBe(true)
    expect(byId(readOnly, 'list-source').getAttribute('aria-readonly')).toBe('true')
    await press(byId(readOnly, 'item-b'))
    expect(byId(readOnly, 'item-b').getAttribute('aria-selected')).toBe('false')

    const items = mount(() => transfer({ isItemDisabled: (item: string) => item === 'a' }))
    await settle()
    expect(byId(items, 'item-a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(items, 'item-a').hasAttribute('data-disabled')).toBe(true)
    expect(byId(items, 'item-b').hasAttribute('aria-disabled')).toBe(false)
  })

  it('names an Action by its text, its aria-label, or its default label', async () => {
    const container = mount(() =>
      h(TransferList.Root, { items: ITEMS, 'aria-label': 'x', defaultValue: ['a'] }, () => [
        h(TransferList.Source, null, () => [
          h(TransferList.Label, null, () => 'Available'),
          h(TransferList.List),
        ]),
        h(TransferList.Target, null, () => [
          h(TransferList.Label, null, () => 'Chosen'),
          h(TransferList.List),
        ]),
        h(TransferList.Action, { action: 'moveToTarget', 'data-testid': 'text' }, () => 'Add'),
        h(TransferList.Action, {
          action: 'moveToSource',
          'aria-label': 'Take back',
          'data-testid': 'own',
        }),
        h(TransferList.Action, { action: 'moveAllToTarget', 'data-testid': 'default' }),
        h(TransferList.Action, { action: 'moveAllToSource', 'data-testid': 'back' }),
        h(TransferList.Action, { action: 'moveDown', 'data-testid': 'down' }),
      ]),
    )
    await settle()
    expect(byId(container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'own').getAttribute('aria-label')).toBe('Take back')
    expect(byId(container, 'default').getAttribute('aria-label')).toBe('Move all to Chosen')
    expect(byId(container, 'back').getAttribute('aria-label')).toBe('Move all to Available')
    expect(byId(container, 'down').getAttribute('aria-label')).toBe('Move down')
  })

  it('keeps an Action that cannot act focusable, and takes focusableWhenDisabled and nativeButton', async () => {
    const container = mount(() =>
      h(TransferList.Root, { items: ITEMS, 'aria-label': 'x' }, () => [
        h(TransferList.Action, { action: 'moveToTarget', 'data-testid': 'a' }, () => 'Add'),
        h(
          TransferList.Action,
          { action: 'moveToTarget', focusableWhenDisabled: false, 'data-testid': 'b' },
          () => 'Add',
        ),
        h(
          TransferList.Action,
          { action: 'moveToTarget', nativeButton: false, render: h('span'), 'data-testid': 'c' },
          () => 'Add',
        ),
      ]),
    )
    await settle()
    expect((byId(container, 'a') as HTMLButtonElement).disabled).toBe(false)
    expect(byId(container, 'a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'a').getAttribute('tabindex')).not.toBe('-1')
    expect((byId(container, 'b') as HTMLButtonElement).disabled).toBe(true)
    expect(byId(container, 'c').tagName).toBe('SPAN')
    expect(byId(container, 'c').getAttribute('role')).toBe('button')
  })

  it('shows the indicator only while selected, or kept mounted', async () => {
    const container = mount(() =>
      h(TransferList.Root, { items: ITEMS, 'aria-label': 'x' }, () => [
        h(TransferList.Source, null, () =>
          h(TransferList.List, { 'aria-label': 'List' }, (item: string) =>
            h(TransferList.Item, { key: item, value: item, 'data-testid': `item-${item}` }, () => [
              h(TransferList.ItemIndicator, { 'data-testid': `ind-${item}` }),
              h(TransferList.ItemIndicator, { keepMounted: true, 'data-testid': `kept-${item}` }),
            ]),
          ),
        ),
        h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
      ]),
    )
    await settle()
    expect(byId(container, 'ind-a')).toBeNull()
    expect(byId(container, 'kept-a').getAttribute('aria-hidden')).toBe('true')
    await press(byId(container, 'item-a'))
    expect(byId(container, 'ind-a').textContent).toBe('✔️')
    expect(byId(container, 'ind-a').tagName).toBe('SPAN')
  })

  it('takes class, className, style and render on the parts, given their state', async () => {
    const container = mount(() =>
      h(
        TransferList.Root,
        {
          items: ITEMS,
          'aria-label': 'x',
          className: (state: { dragging: boolean }) => (state.dragging ? 'drag' : 'rest'),
          style: (state: { disabled: boolean }) => ({ color: state.disabled ? 'red' : 'blue' }),
          'data-testid': 'root',
        } as never,
        () => [
          h(
            TransferList.Source,
            {
              className: (state: { side: string }) => `side-${state.side}`,
              'data-testid': 'source',
            } as never,
            () => [
              h(
                TransferList.List,
                {
                  className: (state: { side: string; empty: boolean }) =>
                    `list-${state.side}-${state.empty}`,
                  'aria-label': 'List',
                  'data-testid': 'list',
                } as never,
                (item: string) =>
                  h(
                    TransferList.Item,
                    {
                      key: item,
                      value: item,
                      render: (props: Record<string, unknown>, state: { side: string }) =>
                        h('li', { ...props, 'data-state': state.side }),
                      'data-testid': `item-${item}`,
                    } as never,
                    () => item,
                  ),
              ),
            ],
          ),
          h(
            TransferList.Action,
            {
              action: 'moveToTarget',
              render: h('a', { 'data-testid': 'action' }),
              nativeButton: false,
            },
            () => 'Add',
          ),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.className).toBe('rest')
    expect(root.style.color).toBe('blue')
    expect(byId(container, 'source').className).toBe('side-source')
    expect(byId(container, 'list').className).toBe('list-source-false')
    expect(byId(container, 'item-a').tagName).toBe('LI')
    expect(byId(container, 'item-a').getAttribute('data-state')).toBe('source')
    expect(byId(container, 'item-a').getAttribute('role')).toBe('option')
    expect(byId(container, 'action').tagName).toBe('A')
  })

  it('submits the chosen items with name, form and itemToStringValue, one input each', async () => {
    const container = mount(() =>
      transfer({
        name: 'letters',
        form: 'f',
        defaultValue: ['b', 'c'],
        itemToStringValue: (item: string) => NAMES[item],
      }),
    )
    await settle()
    const entries = [
      ...container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="letters"]'),
    ]
    expect(entries.map((entry) => [entry.name, entry.value, entry.getAttribute('form')])).toEqual([
      ['letters', 'Beta', 'f'],
      ['letters', 'Gamma', 'f'],
    ])
    await press(byId(container, 'item-a'))
    await press(byId(container, 'to-target'))
    expect(
      [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="letters"]')].map(
        (entry) => entry.value,
      ),
    ).toEqual(['Beta', 'Gamma', 'Alpha'])
  })

  it('compares object items with isItemEqualToValue', async () => {
    const objects = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const container = mount(() =>
      h(
        TransferList.Root,
        {
          items: objects,
          defaultValue: [{ id: 2 }],
          isItemEqualToValue: (item: { id: number }, value: { id: number }) => item.id === value.id,
          itemToStringLabel: (item: { id: number }) => `n${item.id}`,
          'aria-label': 'x',
        },
        () => [
          h(TransferList.Source, null, () =>
            h(
              TransferList.List,
              { 'aria-label': 'S', 'data-testid': 'source' },
              (item: { id: number }) =>
                h(TransferList.Item, { key: item.id, value: item, 'data-testid': `s${item.id}` }),
            ),
          ),
          h(TransferList.Target, null, () =>
            h(
              TransferList.List,
              { 'aria-label': 'T', 'data-testid': 'target' },
              (item: { id: number }) =>
                h(TransferList.Item, { key: item.id, value: item, 'data-testid': `t${item.id}` }),
            ),
          ),
          h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
        ],
      ),
    )
    await settle()
    expect(ids(byId(container, 'source'))).toEqual(['s1', 's3'])
    expect(ids(byId(container, 'target'))).toEqual(['t2'])
  })

  it('numbers the items of a virtualized List by their index', async () => {
    const container = mount(() =>
      h(TransferList.Root, { items: ITEMS, 'aria-label': 'x' }, () => [
        h(TransferList.Source, null, () =>
          h(
            TransferList.List,
            { virtualized: true, 'aria-label': 'List', 'data-testid': 'list' },
            (item: string, index: number) =>
              h(TransferList.Item, {
                key: item,
                value: item,
                index,
                'data-testid': `item-${item}`,
              }),
          ),
        ),
        h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
      ]),
    )
    await settle()
    expect(byId(container, 'item-c').getAttribute('aria-posinset')).toBe('3')
    expect(byId(container, 'item-c').getAttribute('aria-setsize')).toBe('4')
  })

  it('marks items draggable with allowDrag', async () => {
    const container = mount(() => transfer({ allowDrag: true }))
    await settle()
    expect(byId(container, 'item-a').getAttribute('draggable')).toBe('true')
    const off = mount(() => transfer())
    await settle()
    expect(byId(off, 'item-a').hasAttribute('draggable')).toBe(false)
  })

  it('reports the Field state on the Root and writes its name', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'picks' }, () =>
        transfer({ defaultValue: ['a'], 'data-testid': 'root' }),
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.hasAttribute('data-focused')).toBe(false)
    root.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    root.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(container.querySelector('input[type="hidden"][name="picks"]')).not.toBeNull()
  })

  it('throws for a part outside a Root', async () => {
    expect(() => mount(() => h(TransferList.Source))).toThrow(/TransferListRootContext is missing/)
    expect(() => mount(() => h(TransferList.Action, { action: 'moveToTarget' }))).toThrow(
      /TransferListRootContext is missing/,
    )
    expect(() => mount(() => h(TransferList.Item, { value: 'a' }))).toThrow(
      /TransferListRootContext is missing/,
    )
    logs.forEach((log) => log.mockClear())
  })

  it('warns for a part outside a side, a group with no name, no action and an unnamed Filter', async () => {
    mount(() =>
      h(TransferList.Root, { items: ITEMS }, () => [
        h(TransferList.Label, null, () => 'Loose'),
        h(TransferList.Source, null, () => [
          h(TransferList.Filter),
          h(TransferList.List, { 'aria-label': 'List' }, () => null),
        ]),
      ]),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 10))
    const text = logged()
    expect(text).toContain('rendered outside TransferList.Source and TransferList.Target')
    expect(text).toContain('the group has no accessible name')
    expect(text).toContain('the Root has no TransferList.Action')
    expect(text).toContain('a TransferList.Filter has no accessible name')
    clearLogs()
  })

  it('warns for a controlled value without onValueChange, once', async () => {
    mount(() => transfer({ value: ['a'] }))
    await settle()
    const first = logged()
    expect(first.match(/`value` is set without `onValueChange`/g)).toHaveLength(1)
    clearLogs()
  })

  it('renders on the server and hydrates without logging', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="group"')
    expect(html).toContain('name="letters"')
    expect(html).toContain('role="listbox"')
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
    expect(container.querySelectorAll('[role="option"]').length).toBe(4)
    expect(logged()).toBe('')
    const target = byId(container, 'item-b')
    await press(byId(container, 'to-source'))
    await press(target)
    await press(byId(container, 'to-source'))
    expect(ids(byId(container, 'list-source'))).toEqual(['item-a', 'item-b', 'item-c', 'item-d'])
  })
})
