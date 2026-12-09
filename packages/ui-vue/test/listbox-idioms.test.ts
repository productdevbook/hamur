import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Listbox } from '../src/listbox'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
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

const list = (rootProps: Record<string, unknown> = {}, itemProps: Record<string, unknown> = {}) =>
  h(Listbox.Root, { 'aria-label': 'Letters', 'data-testid': 'root', ...rootProps }, () => [
    h(Listbox.Item, { value: 'a', 'data-testid': 'a', ...itemProps }, () => [
      h(Listbox.ItemText, { 'data-testid': 'a-text' }, () => 'A'),
      h(Listbox.ItemIndicator, { 'data-testid': 'a-indicator' }),
    ]),
    h(Listbox.Item, { value: 'b', 'data-testid': 'b' }, () => 'B'),
    h(Listbox.Group, { 'data-testid': 'group' }, () => [
      h(Listbox.GroupLabel, { 'data-testid': 'label' }, () => 'More'),
      h(Listbox.Item, { value: 'c', 'data-testid': 'c' }, () => 'C'),
    ]),
    h(Listbox.Separator, { 'data-testid': 'separator' }),
  ])

const tree = () => list({ defaultValue: 'b', name: 'letters' })

describe('Listbox: the idioms of the Listbox before the primitive', () => {
  it('renders the roles, states and ARIA of every part', async () => {
    const container = mount(() => list({ defaultValue: 'b', multiple: false }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('listbox')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'a').getAttribute('role')).toBe('option')
    expect(byId(container, 'a').getAttribute('aria-selected')).toBe('false')
    expect(byId(container, 'b').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'b').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'group').getAttribute('role')).toBe('group')
    expect(byId(container, 'group').getAttribute('aria-labelledby')).toBe(
      byId(container, 'label').id,
    )
    expect(byId(container, 'label').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'separator').getAttribute('role')).toBe('presentation')
    expect(byId(container, 'separator').getAttribute('data-orientation')).toBe('horizontal')
    expect(byId(container, 'a-text').tagName).toBe('DIV')
  })

  it('selects on a click and reports valueChange with its details, and the model', async () => {
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    const container = mount(() =>
      list({ onValueChange, 'onUpdate:value': onUpdate, defaultValue: 'a' }),
    )
    await settle()
    await press(byId(container, 'b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(onValueChange.mock.calls[0][1].event).toBeInstanceOf(Event)
    expect(onUpdate).toHaveBeenCalledWith('b')
    expect(byId(container, 'b').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'a').getAttribute('aria-selected')).toBe('false')
  })

  it('keeps a controlled value until the parent changes it, and a canceled change', async () => {
    const value = ref('a')
    const container = mount(() =>
      list({
        value: value.value,
        onValueChange: (next: string, details: { cancel(): void }) => {
          if (next === 'c') details.cancel()
          else value.value = next
        },
      }),
    )
    await settle()
    await press(byId(container, 'b'))
    expect(byId(container, 'b').getAttribute('aria-selected')).toBe('true')
    await press(byId(container, 'c'))
    expect(byId(container, 'c').getAttribute('aria-selected')).toBe('false')
    expect(byId(container, 'b').getAttribute('aria-selected')).toBe('true')
  })

  it('selects several items with multiple, writing one hidden input each', async () => {
    const container = mount(() => list({ multiple: true, name: 'letters', defaultValue: ['a'] }))
    await settle()
    expect(byId(container, 'root').getAttribute('aria-multiselectable')).toBe('true')
    await press(byId(container, 'b'))
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(inputs.map((input) => [input.name, input.value])).toEqual([
      ['letters', 'a'],
      ['letters', 'b'],
    ])
    await press(byId(container, 'a'))
    expect(byId(container, 'a').getAttribute('aria-selected')).toBe('false')
  })

  it('moves the highlight with the arrow keys, Home and End, and reports highlightChange', async () => {
    const onHighlightChange = vi.fn()
    const container = mount(() => list({ onHighlightChange }))
    await settle()
    byId(container, 'a').focus()
    await settle()
    expect(onHighlightChange).toHaveBeenLastCalledWith('a')
    await key(byId(container, 'a'), 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'b'))
    expect(byId(container, 'b').hasAttribute('data-highlighted')).toBe(true)
    await key(byId(container, 'b'), 'End')
    expect(document.activeElement).toBe(byId(container, 'c'))
    await key(byId(container, 'c'), 'Home')
    expect(document.activeElement).toBe(byId(container, 'a'))
    expect(onHighlightChange).toHaveBeenLastCalledWith('a')
  })

  it('moves focus to the item of highlightedValue only while focus is inside', async () => {
    const highlighted = ref<string>('a')
    const container = mount(() => list({ highlightedValue: highlighted.value }))
    await settle()
    expect(document.activeElement).not.toBe(byId(container, 'c'))
    byId(container, 'a').focus()
    await settle()
    highlighted.value = 'c'
    await settle()
    expect(document.activeElement).toBe(byId(container, 'c'))
  })

  it('disables the list and an item, and a read-only list keeps its value', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => [
      list({ disabled: true, onValueChange }),
      h(
        Listbox.Root,
        { readOnly: true, 'aria-label': 'ro', onValueChange, 'data-testid': 'ro' },
        () => h(Listbox.Item, { value: 'x', 'data-testid': 'x' }, () => 'X'),
      ),
    ])
    await settle()
    const root = container.querySelector('[data-testid="root"]')!
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    await press(byId(container, 'a'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId(container, 'ro').getAttribute('aria-readonly')).toBe('true')
    await press(byId(container, 'x'))
    expect(onValueChange).not.toHaveBeenCalled()
    const each = mount(() => list({ onValueChange }, { disabled: true }))
    await settle()
    await press(byId(each, 'a'))
    expect(byId(each, 'a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(each, 'a').hasAttribute('data-disabled')).toBe(true)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps the last selection with disallowEmptySelection', async () => {
    const container = mount(() =>
      list({ multiple: true, disallowEmptySelection: true, defaultValue: ['a'] }),
    )
    await settle()
    await press(byId(container, 'a'))
    expect(byId(container, 'a').getAttribute('aria-selected')).toBe('true')
  })

  it('renders the indicator only while selected, or kept mounted, with its default content', async () => {
    const container = mount(() => list({ defaultValue: 'b' }))
    await settle()
    expect(container.querySelector('[data-testid="a-indicator"]')).toBe(null)
    await press(byId(container, 'a'))
    const indicator = byId(container, 'a-indicator')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.textContent).toBe('✔️')
    const kept = mount(() =>
      h(Listbox.Root, { 'aria-label': 'k' }, () =>
        h(Listbox.Item, { value: 'k' }, () =>
          h(Listbox.ItemIndicator, { keepMounted: true, 'data-testid': 'kept' }, () => 'yes'),
        ),
      ),
    )
    await settle()
    expect(byId(kept, 'kept').textContent).toBe('yes')
  })

  it('renders the Empty content only while the list has no item', async () => {
    const show = ref(false)
    const container = mount(() =>
      h(Listbox.Root, { 'aria-label': 'e' }, () => [
        show.value ? h(Listbox.Item, { value: 'a' }, () => 'A') : null,
        h(Listbox.Empty, { 'data-testid': 'empty' }, () => 'Nothing'),
      ]),
    )
    await settle()
    expect(byId(container, 'empty').textContent).toBe('Nothing')
    expect(container.querySelector('[role="listbox"]')!.hasAttribute('data-empty')).toBe(true)
    show.value = true
    await settle()
    // In a browser the Empty part plays its exit and unmounts a frame later.
    await vi.waitFor(() => expect(container.querySelector('[data-testid="empty"]')).toBe(null))
  })

  it('takes render as an element and as a function, and class and style as functions', async () => {
    const container = mount(() =>
      h(Listbox.Root, { 'aria-label': 'r' }, () => [
        h(Listbox.Item, { value: 'a', render: h('li', { 'data-testid': 'li' }) }, () => 'A'),
        h(
          Listbox.Item,
          {
            value: 'b',
            render: (props: Record<string, unknown>, state: { selected: boolean }) =>
              h('p', { ...props, 'data-testid': 'p', 'data-state': String(state.selected) }),
            className: (state: { selected: boolean }) => (state.selected ? 'on' : 'off'),
            style: (state: { selected: boolean }) => ({ color: state.selected ? 'red' : 'blue' }),
          } as never,
          () => 'B',
        ),
      ]),
    )
    await settle()
    expect(byId(container, 'li').tagName).toBe('LI')
    expect(byId(container, 'li').getAttribute('role')).toBe('option')
    expect(byId(container, 'p').tagName).toBe('P')
    expect(byId(container, 'p').getAttribute('data-state')).toBe('false')
    expect(byId(container, 'p').className).toBe('off')
    expect(byId(container, 'p').style.color).toBe('blue')
  })

  it('exposes the elements as $el and gives the hidden input to inputRef', async () => {
    let rootInstance: { $el: HTMLElement } | null = null
    let itemInstance: { $el: HTMLElement } | null = null
    let input: HTMLInputElement | null = null
    const container = mount(() =>
      h(
        Listbox.Root,
        {
          'aria-label': 'x',
          ref: (value: any) => (rootInstance = value),
          inputRef: (element: HTMLInputElement | null) => (input = element),
          'data-testid': 'root',
        },
        () => h(Listbox.Item, { value: 'a', ref: (value: any) => (itemInstance = value) }),
      ),
    )
    await settle()
    expect(rootInstance!.$el).toBe(byId(container, 'root'))
    expect(itemInstance!.$el.getAttribute('role')).toBe('option')
    expect(input).toBeInstanceOf(HTMLInputElement)
    expect(input!.getAttribute('aria-hidden')).toBe('true')
  })

  it('reads the value through the form: name, the hidden input and Field state', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'letter' }, () =>
        h(Listbox.Root, { 'aria-label': 'f', defaultValue: 'b', 'data-testid': 'root' }, () => [
          h(Listbox.Item, { value: 'a', 'data-testid': 'a' }, () => 'A'),
          h(Listbox.Item, { value: 'b' }, () => 'B'),
        ]),
      ),
    )
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
    expect(input.name).toBe('letter')
    expect(input.value).toBe('b')
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(true)
    await press(byId(container, 'a'))
    expect(input.value).toBe('a')
    expect(byId(container, 'root').hasAttribute('data-dirty')).toBe(true)
  })

  it('compares object values with isItemEqualToValue and writes itemToStringValue', async () => {
    const container = mount(() =>
      h(
        Listbox.Root,
        {
          'aria-label': 'o',
          name: 'obj',
          defaultValue: { id: 1 },
          isItemEqualToValue: (a: any, b: any) => a.id === b.id,
          itemToStringValue: (item: any) => `id-${item.id}`,
        },
        () => [
          h(Listbox.Item, { value: { id: 1 }, 'data-testid': 'one' }, () => 'One'),
          h(Listbox.Item, { value: { id: 2 }, 'data-testid': 'two' }, () => 'Two'),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'one').getAttribute('aria-selected')).toBe('true')
    expect(container.querySelector<HTMLInputElement>('input[name="obj"]')!.value).toBe('id-1')
  })

  it('numbers the items of a virtualized list from its items', async () => {
    const items = ['a', 'b', 'c', 'd']
    const container = mount(() =>
      h(Listbox.Root, { 'aria-label': 'v', virtualized: true, items }, () => [
        h(Listbox.Item, { value: 'c', 'data-testid': 'c' }, () => 'C'),
        h(Listbox.Item, { value: 'a', index: 0, count: 10, 'data-testid': 'a' }, () => 'A'),
      ]),
    )
    await settle()
    expect(byId(container, 'c').getAttribute('aria-posinset')).toBe('3')
    expect(byId(container, 'c').getAttribute('aria-setsize')).toBe('4')
    expect(byId(container, 'a').getAttribute('aria-posinset')).toBe('1')
    expect(byId(container, 'a').getAttribute('aria-setsize')).toBe('10')
  })

  it('throws for a part outside its parent, with the part messages', () => {
    const errors: string[] = []
    const run = (render: () => VNode) => {
      const container = document.createElement('div')
      const app = createApp({ render })
      app.config.errorHandler = (error) => errors.push((error as Error).message)
      app.config.warnHandler = () => {}
      app.mount(container)
      app.unmount()
    }
    run(() => h(Listbox.Item, { value: 'a' }))
    run(() => h(Listbox.Root, { 'aria-label': 'x' }, () => h(Listbox.ItemIndicator)))
    run(() => h(Listbox.Root, { 'aria-label': 'x' }, () => h(Listbox.GroupLabel)))
    expect(errors).toEqual([
      'Base UI: ListboxRootContext is missing. Listbox parts must be placed within <Listbox.Root>.',
      'Base UI: ListboxItemContext is missing. ListboxItem parts must be placed within <Listbox.Item>.',
      'Base UI: ListboxGroupContext is missing. ListboxGroup parts must be placed within <Listbox.Group>.',
    ])
  })

  it('warns for a list with no accessible name', async () => {
    const spy = logs[1] as unknown as { mockClear(): void }
    const container = mount(() => h(Listbox.Root, null, () => h(Listbox.Item, { value: 'a' })))
    await settle()
    const messages = logs[1].mock.calls.map((call) => String(call[0]))
    spy.mockClear()
    expect(container.querySelector('[role="listbox"]')).not.toBe(null)
    expect(messages.some((message) => message.includes('A Listbox has no accessible name'))).toBe(
      true,
    )
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('role="listbox"')
    expect(html).toContain('aria-selected="true"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: tree })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'b').getAttribute('aria-selected')).toBe('true')
    await press(byId(container, 'a'))
    expect(byId(container, 'a').getAttribute('aria-selected')).toBe('true')
  })
})
