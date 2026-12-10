import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { SortableList } from '../src/sortable-list'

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
const order = (container: Element) =>
  [...container.querySelectorAll('li')].map((element) => element.getAttribute('data-testid'))

const ITEMS = ['a', 'b', 'c']

const item = (value: string, props: Record<string, unknown> = {}, buttons = true) =>
  h(SortableList.Item, { key: value, value, 'data-testid': `item-${value}`, ...props }, () => [
    h(SortableList.Handle, { 'data-testid': `handle-${value}` }, () =>
      h('svg', { 'aria-hidden': 'true' }),
    ),
    buttons
      ? [
          h(SortableList.MoveButton, { to: 'previous', 'data-testid': `up-${value}` }, () => 'up'),
          h(SortableList.MoveButton, { to: 'next', 'data-testid': `down-${value}` }, () => 'down'),
        ]
      : null,
    h('span', value),
  ])

const list = (
  props: Record<string, unknown> = {},
  values: string[] = ITEMS,
  itemProps: Record<string, Record<string, unknown>> = {},
) =>
  h(
    SortableList.Root,
    { 'data-testid': 'root', ...props },
    {
      default: () =>
        h(
          SortableList.List,
          { 'aria-label': 'Tasks', 'data-testid': 'list' },
          { item: (value: string) => item(value, itemProps[value]) },
        ),
    },
  )

const serverRender = () =>
  h('div', [list({ defaultValue: ITEMS, name: 'tasks', orientation: 'horizontal' })])

describe('SortableList: the idioms of the Sortable List before the primitive', () => {
  it('renders a div Root, an ol List, li Items, button Handles and MoveButtons, the instructions and the status region', async () => {
    const container = mount(() => list({ defaultValue: ITEMS }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-sorting')).toBe(false)
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const ol = byId(container, 'list')
    expect(ol.tagName).toBe('OL')
    expect(ol.getAttribute('role')).toBe('list')
    expect(ol.getAttribute('aria-label')).toBe('Tasks')
    expect(order(container)).toEqual(['item-a', 'item-b', 'item-c'])
    const first = byId(container, 'item-a')
    expect(first.tagName).toBe('LI')
    expect(first.getAttribute('role')).toBe('listitem')
    expect(first.getAttribute('data-index')).toBe('0')
    expect(byId(container, 'item-c').getAttribute('data-index')).toBe('2')
    const handle = byId(container, 'handle-a')
    expect(handle.tagName).toBe('BUTTON')
    expect(handle.getAttribute('type')).toBe('button')
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(handle.getAttribute('aria-keyshortcuts')).toBeTruthy()
    expect(handle.getAttribute('aria-label')).toContain('a')
    const instructions = [...root.children].find((child) => child.hasAttribute('hidden'))!
    expect(instructions.tagName).toBe('SPAN')
    expect(instructions.textContent).not.toBe('')
    expect(handle.getAttribute('aria-describedby')).toBe(instructions.id)
    const status = [...root.children].find((child) => child.getAttribute('role') === 'status')!
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(root.lastElementChild!.tagName).toBe('INPUT')
    expect(byId(container, 'up-a').tagName).toBe('BUTTON')
  })

  it('exposes the Root element and an Item element as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const itemRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(SortableList.Root, { ref: rootRef, defaultValue: ['a'], 'data-testid': 'root' }, () =>
        h(SortableList.List, null, () =>
          h(SortableList.Item, { ref: itemRef, value: 'a', 'data-testid': 'item-a' }, () =>
            h(SortableList.Handle, { 'aria-label': 'x' }),
          ),
        ),
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
    expect(itemRef.value!.$el).toBe(byId(container, 'item-a'))
  })

  it('renders the item slot of the List for each entry of the value, with its index, or the default slot', async () => {
    const seen: [string, number][] = []
    const container = mount(() =>
      h(SortableList.Root, { defaultValue: ITEMS }, () =>
        h(SortableList.List, null, {
          item: (value: string, index: number) => {
            seen.push([value, index])
            return item(value, {}, false)
          },
        }),
      ),
    )
    await settle()
    expect(seen.slice(0, 3)).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ])
    expect(order(container)).toEqual(['item-a', 'item-b', 'item-c'])
    const plain = mount(() =>
      h(SortableList.Root, { defaultValue: ITEMS }, () =>
        h(SortableList.List, null, () => ITEMS.map((value) => item(value, {}, false))),
      ),
    )
    await settle()
    expect(order(plain)).toEqual(['item-a', 'item-b', 'item-c'])
  })

  it('moves an item with a MoveButton: valueChange, then update:value, with the move in the details', async () => {
    const valueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      list({ defaultValue: ITEMS, onValueChange: valueChange, 'onUpdate:value': model }),
    )
    await settle()
    byId(container, 'down-a').click()
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toEqual(['b', 'a', 'c'])
    const details = valueChange.mock.calls[0][1]
    expect(details.reason).toBe('trigger-press')
    expect(details.item).toBe('a')
    expect(details.from).toBe(0)
    expect(details.to).toBe(1)
    expect(model.mock.calls).toEqual([[['b', 'a', 'c']]])
    expect(byId(container, 'item-a').getAttribute('data-index')).toBe('1')
    expect(byId(container, 'item-b').getAttribute('data-index')).toBe('0')
  })

  it('follows a v-model:value, keeps a controlled value the parent holds and refuses a canceled move', async () => {
    const value = ref(['a', 'b', 'c'])
    const container = mount(() =>
      list({
        value: value.value,
        'onUpdate:value': (next: string[]) => (value.value = next),
      }),
    )
    await settle()
    byId(container, 'down-b').click()
    await settle()
    expect(value.value).toEqual(['a', 'c', 'b'])
    expect(order(container)).toEqual(['item-a', 'item-c', 'item-b'])
    value.value = ['c', 'b', 'a']
    await settle()
    expect(order(container)).toEqual(['item-c', 'item-b', 'item-a'])

    const held = mount(() => list({ value: ITEMS, onValueChange: () => {} }))
    await settle()
    byId(held, 'down-a').click()
    await settle()
    expect(order(held)).toEqual(['item-a', 'item-b', 'item-c'])

    const canceled = mount(() =>
      list({
        defaultValue: ITEMS,
        onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    byId(canceled, 'down-a').click()
    await settle()
    expect(order(canceled)).toEqual(['item-a', 'item-b', 'item-c'])
  })

  it('picks an item up with Space, moves it with the arrow keys, drops it with Space and cancels with Escape', async () => {
    const valueChange = vi.fn()
    const container = mount(() => list({ defaultValue: ITEMS, onValueChange: valueChange }))
    await settle()
    const handle = byId(container, 'handle-a')
    handle.focus()
    key(handle, ' ')
    await settle()
    expect(handle.getAttribute('aria-pressed')).toBe('true')
    expect(byId(container, 'item-a').hasAttribute('data-grabbed')).toBe(true)
    expect(byId(container, 'item-a').hasAttribute('data-dragging')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-sorting')).toBe(true)
    expect(byId(container, 'item-b').hasAttribute('data-dragging')).toBe(false)
    key(handle, 'ArrowDown')
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
    key(handle, ' ')
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toEqual(['b', 'a', 'c'])
    expect(valueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(byId(container, 'root').hasAttribute('data-sorting')).toBe(false)
    expect(byId(container, 'handle-a').getAttribute('aria-pressed')).toBe('false')

    const again = byId(container, 'handle-c')
    again.focus()
    key(again, 'Enter')
    key(again, 'ArrowUp')
    key(again, 'Escape')
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(byId(container, 'root').hasAttribute('data-sorting')).toBe(false)
    expect(order(container)).toEqual(['item-b', 'item-a', 'item-c'])
  })

  it('disables the MoveButtons whose move does not apply, and names them', async () => {
    const container = mount(() => list({ defaultValue: ITEMS }))
    await settle()
    const up = byId(container, 'up-a')
    expect(up.getAttribute('aria-disabled')).toBe('true')
    expect(up.hasAttribute('data-disabled')).toBe(true)
    expect(up.getAttribute('data-to')).toBe('previous')
    expect(up.getAttribute('aria-label')).toContain('a')
    const down = byId(container, 'down-a')
    expect(down.getAttribute('aria-disabled')).toBeNull()
    expect(down.hasAttribute('data-disabled')).toBe(false)
    expect(byId(container, 'down-c').getAttribute('aria-disabled')).toBe('true')
    up.click()
    await settle()
    expect(order(container)).toEqual(['item-a', 'item-b', 'item-c'])
  })

  it('keeps an Item with `disabled` in place: its Handle and MoveButtons are inert', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      list({ defaultValue: ITEMS, onValueChange: valueChange }, ITEMS, { b: { disabled: true } }),
    )
    await settle()
    expect(byId(container, 'item-b').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'handle-b').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'down-b').getAttribute('aria-disabled')).toBe('true')
    byId(container, 'handle-b').focus()
    key(byId(container, 'handle-b'), ' ')
    await settle()
    expect(byId(container, 'handle-b').getAttribute('aria-pressed')).toBe('false')
    byId(container, 'down-b').click()
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
  })

  it('is inert when disabled or read-only, and the hidden inputs still submit', async () => {
    const valueChange = vi.fn()
    const disabled = mount(() => list({ defaultValue: ITEMS, disabled: true, name: 'x' }))
    await settle()
    expect(byId(disabled, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(disabled, 'handle-a').getAttribute('aria-disabled')).toBe('true')
    expect(disabled.querySelector('input[type="hidden"]')!.hasAttribute('disabled')).toBe(true)

    const readOnly = mount(() =>
      list({ defaultValue: ITEMS, readOnly: true, name: 'x', onValueChange: valueChange }),
    )
    await settle()
    expect(byId(readOnly, 'root').hasAttribute('data-readonly')).toBe(true)
    expect(byId(readOnly, 'handle-a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(readOnly, 'handle-a').hasAttribute('data-disabled')).toBe(false)
    expect(byId(readOnly, 'down-a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(readOnly, 'down-a').hasAttribute('data-disabled')).toBe(false)
    byId(readOnly, 'down-a').click()
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
    expect(readOnly.querySelectorAll('input[type="hidden"][name="x"]')).toHaveLength(3)
  })

  it('refuses the places canMove refuses', async () => {
    const container = mount(() =>
      list({
        defaultValue: ITEMS,
        canMove: ({ to }: { to: number }) => to !== 1,
      }),
    )
    await settle()
    byId(container, 'down-a').click()
    await settle()
    expect(order(container)).toEqual(['item-b', 'item-c', 'item-a'])
  })

  it('submits one hidden input per item, in order, under name and form, with itemToStringValue', async () => {
    const container = mount(() =>
      list({
        defaultValue: ITEMS,
        name: 'tasks',
        form: 'f',
        itemToStringValue: (value: string) => value.toUpperCase(),
      }),
    )
    await settle()
    const inputs = [
      ...container.querySelectorAll('input[type="hidden"][name="tasks"]'),
    ] as HTMLInputElement[]
    expect(inputs.map((input) => input.value)).toEqual(['A', 'B', 'C'])
    expect(inputs.every((input) => input.getAttribute('form') === 'f')).toBe(true)
    byId(container, 'down-a').click()
    await settle()
    expect(
      [...container.querySelectorAll('input[type="hidden"][name="tasks"]')].map(
        (input) => (input as HTMLInputElement).value,
      ),
    ).toEqual(['B', 'A', 'C'])
  })

  it('names the List with the Field label and describes it, and reports the Field state', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'tasks', 'data-testid': 'field' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Tasks'),
        h(SortableList.Root, { defaultValue: ITEMS, 'data-testid': 'root' }, () =>
          h(SortableList.List, { 'data-testid': 'list' }, { item: (v: string) => item(v) }),
        ),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Drag to order'),
      ]),
    )
    await settle()
    const ol = byId(container, 'list')
    expect(ol.getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    expect(ol.getAttribute('aria-describedby')).toContain(byId(container, 'description').id)
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(true)
    byId(container, 'down-a').click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-dirty')).toBe(true)
    byId(container, 'handle-b').focus()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-focused')).toBe(true)
    byId(container, 'handle-b').blur()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-touched')).toBe(true)
  })

  it('assigns actionsRef the move and cancel actions', async () => {
    const actions = {
      current: null as null | { move(item: string, to: number): boolean; cancel(): void },
    }
    const container = mount(() => list({ defaultValue: ITEMS, actionsRef: actions }))
    await settle()
    expect(typeof actions.current!.move).toBe('function')
    expect(typeof actions.current!.cancel).toBe('function')
    actions.current!.move('c', 0)
    await settle()
    expect(order(container)).toEqual(['item-c', 'item-a', 'item-b'])
  })

  it('takes labels: its own instructions, and none with an empty text', async () => {
    const container = mount(() =>
      list({ defaultValue: ITEMS, labels: { instructions: 'Use Space' } }),
    )
    await settle()
    const root = byId(container, 'root')
    expect([...root.children].some((child) => child.textContent === 'Use Space')).toBe(true)
    const none = mount(() => list({ defaultValue: ITEMS, labels: { instructions: '' } }))
    await settle()
    expect([...byId(none, 'root').children].some((child) => child.hasAttribute('hidden'))).toBe(
      false,
    )
    expect(byId(none, 'handle-a').getAttribute('aria-describedby')).toBeNull()
  })

  it('takes the orientation as data-orientation and class, className, style and render', async () => {
    const container = mount(() =>
      h(
        SortableList.Root,
        {
          defaultValue: ['a'],
          orientation: 'grid',
          'data-testid': 'root',
          class: 'own',
          style: { color: 'red' },
        },
        () =>
          h(SortableList.List, { className: 'list-class', 'data-testid': 'list' }, () =>
            h(
              SortableList.Item,
              { value: 'a', 'data-testid': 'item-a', render: h('section') },
              () => [
                h(SortableList.Handle, {
                  'data-testid': 'handle',
                  render: h('span'),
                  nativeButton: false,
                }),
              ],
            ),
          ),
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.getAttribute('data-orientation')).toBe('grid')
    expect(root.classList.contains('own')).toBe(true)
    expect(root.style.color).toBe('red')
    expect(byId(container, 'list').classList.contains('list-class')).toBe(true)
    expect(byId(container, 'item-a').tagName).toBe('SECTION')
    expect(byId(container, 'handle').tagName).toBe('SPAN')
    expect(byId(container, 'handle').getAttribute('role')).toBe('button')
  })

  it('names a Handle with its own aria-label or aria-labelledby in place of the generated one', async () => {
    const container = mount(() =>
      h(SortableList.Root, { defaultValue: ['a', 'b'] }, () =>
        h(SortableList.List, null, () => [
          h(SortableList.Item, { value: 'a' }, () =>
            h(SortableList.Handle, { 'aria-label': 'Reorder A', 'data-testid': 'handle-a' }),
          ),
          h(SortableList.Item, { value: 'b' }, () =>
            h(SortableList.Handle, { 'aria-labelledby': 'someone', 'data-testid': 'handle-b' }),
          ),
        ]),
      ),
    )
    await settle()
    expect(byId(container, 'handle-a').getAttribute('aria-label')).toBe('Reorder A')
    expect(byId(container, 'handle-b').getAttribute('aria-label')).toBeNull()
    expect(byId(container, 'handle-b').getAttribute('aria-labelledby')).toBe('someone')
  })

  it('throws for a part outside a Root and warns for a Handle and a MoveButton outside an Item', async () => {
    expect(() => mount(() => h(SortableList.List))).toThrow(/SortableListRootContext is missing/)
    clearLogs()
    expect(() => mount(() => h(SortableList.Item, { value: 'a' }))).toThrow(
      /SortableListRootContext is missing/,
    )
    clearLogs()
    mount(() =>
      h(SortableList.Root, { defaultValue: ['a'] }, () =>
        h(SortableList.List, null, () => [
          h(SortableList.Handle, { 'aria-label': 'x' }),
          h(SortableList.MoveButton, { to: 'next', 'aria-label': 'y' }),
        ]),
      ),
    )
    await settle()
    expect(logged()).toMatch(/Handle/)
    expect(logged()).toMatch(/MoveButton/)
    clearLogs()
  })

  it('renders on the server and hydrates without logging', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="list"')
    expect(html).toContain('data-orientation="horizontal"')
    expect(html).toContain('name="tasks"')
    const container = document.createElement('div')
    container.innerHTML = html
    const parsed = container.innerHTML
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(container.querySelectorAll('li')).toHaveLength(3)
    expect(container.innerHTML).toBe(parsed)
  })
})
