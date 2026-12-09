import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ListboxAuditFixture from './fixtures/ListboxAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

const NAMES = [
  'root',
  ...['a', 'b', 'c'].flatMap((letter) => [
    `item-${letter}`,
    `text-${letter}`,
    `indicator-${letter}`,
  ]),
  'separator',
  'group',
  'group-label',
  'empty',
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(NAMES.map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(ListboxAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    query,
    get: (id: string) => query(id)!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const press = (element: Element) => {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }))

describe('Listbox: parts', () => {
  it('renders the roles and the attributes of every part', async () => {
    const view = await render({ root: { defaultValue: 'b' } })
    const root = view.get('root')
    expect(root.getAttribute('role')).toBe('listbox')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(view.get('item-a').getAttribute('role')).toBe('option')
    expect(view.get('item-a').getAttribute('aria-selected')).toBe('false')
    expect(view.get('item-b').getAttribute('aria-selected')).toBe('true')
    expect(view.get('item-b').hasAttribute('data-selected')).toBe(true)
    expect(view.query('indicator-a')).toBeNull()
    expect(view.get('indicator-b').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('indicator-b').textContent).toBe('✔️')
    expect(view.get('separator').getAttribute('role')).toBe('presentation')
    expect(view.get('separator').getAttribute('data-orientation')).toBe('horizontal')
    expect(view.get('group').getAttribute('role')).toBe('group')
    expect(view.get('group').getAttribute('aria-labelledby')).toBe(
      view.get('group-label').getAttribute('id'),
    )
    expect(view.get('group-label').getAttribute('aria-hidden')).toBe('true')
    expect(view.query('empty')).toBeNull()
  })

  it('shows the empty content only while the list has no items', async () => {
    const view = await render()
    expect(view.query('empty')).toBeNull()
    const empty = await render({ variant: 'empty' })
    expect(empty.query('empty')?.textContent).toBe('Nothing')
    expect(empty.get('root').hasAttribute('data-empty')).toBe(true)
  })

  it('keeps an item index and posinset for a windowed list', async () => {
    const view = await render({ variant: 'virtual' })
    expect(view.get('item-c').getAttribute('aria-posinset')).toBe('3')
    expect(view.get('item-c').getAttribute('aria-setsize')).toBe('4')
    expect(view.get('item-d').getAttribute('aria-posinset')).toBe('4')
  })

  it('renders the flags on the root', async () => {
    const view = await render({
      root: { disabled: true, readOnly: true, required: true, multiple: true },
    })
    const root = view.get('root')
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.getAttribute('aria-readonly')).toBe('true')
    expect(root.getAttribute('aria-required')).toBe('true')
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    for (const name of ['disabled', 'readonly', 'required', 'multiple']) {
      expect(root.hasAttribute(`data-${name}`)).toBe(true)
    }
  })
})

describe('Listbox: value', () => {
  it('selects on press and reports the value with a pointer reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    press(view.get('item-b'))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.get('item-b').getAttribute('aria-selected')).toBe('true')
  })

  it('keeps the old value when the change is canceled', async () => {
    const view = await render({
      root: { defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    press(view.get('item-b'))
    await settle()
    expect(view.get('item-a').getAttribute('aria-selected')).toBe('true')
    expect(view.get('item-b').getAttribute('aria-selected')).toBe('false')
  })

  it('follows a controlled value', async () => {
    const view = await render({ root: { value: 'a' } })
    press(view.get('item-b'))
    await settle()
    expect(view.get('item-a').getAttribute('aria-selected')).toBe('true')
    await view.update({ root: { value: 'c' } })
    expect(view.get('item-c').getAttribute('aria-selected')).toBe('true')
  })

  it('selects several items with multiple', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { multiple: true, onValueChange } })
    press(view.get('item-a'))
    press(view.get('item-c'))
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['a', 'c'])
    press(view.get('item-a'))
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['c'])
  })

  it('moves focus with the arrow keys and selects with the keyboard', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    view.get('item-a').focus()
    key(view.get('item-a'), 'ArrowDown')
    await settle()
    expect(document.activeElement).toBe(view.get('item-b'))
    key(view.get('item-b'), 'Enter')
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('b')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
  })

  it('does not select a disabled item or when the list is disabled or read only', async () => {
    const onValueChange = vi.fn()
    const disabled = await render({ item: { disabled: true }, root: { onValueChange } })
    press(disabled.get('item-a'))
    const readOnly = await render({ root: { readOnly: true, onValueChange } })
    press(readOnly.get('item-a'))
    const list = await render({ root: { disabled: true, onValueChange } })
    press(list.get('item-a'))
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does not clear the last item with disallowEmptySelection', async () => {
    const view = await render({
      root: { multiple: true, defaultValue: ['a'], disallowEmptySelection: true },
    })
    press(view.get('item-a'))
    await settle()
    expect(view.get('item-a').getAttribute('aria-selected')).toBe('true')
  })

  it('moves focus to highlightedValue and reports highlight changes', async () => {
    const onHighlightChange = vi.fn()
    const view = await render({ root: { onHighlightChange } })
    view.get('item-a').focus()
    await view.update({ root: { onHighlightChange, highlightedValue: 'c' } })
    expect(document.activeElement).toBe(view.get('item-c'))
    key(view.get('item-c'), 'ArrowUp')
    await settle()
    expect(onHighlightChange).toHaveBeenCalledWith('b')
  })

  it('takes the value of a bind:value', async () => {
    const view = await render({ variant: 'bound', value: 'a' })
    press(view.get('item-b'))
    await settle()
    expect(view.get('bound').textContent).toBe('b')
  })
})

describe('Listbox: form', () => {
  it('submits each value of a multiple list under its name', async () => {
    const view = await render({ variant: 'form' })
    const named = Array.from(view.container.querySelectorAll<HTMLInputElement>('input')).filter(
      (input) => input.name === 'letters',
    )
    expect(named.map((input) => input.value)).toEqual(['a', 'c'])
  })

  it('renders a hidden input with the name for a single value', async () => {
    const view = await render({ root: { name: 'letter', defaultValue: 'b' } })
    const inputs = Array.from(view.container.querySelectorAll<HTMLInputElement>('input'))
    expect(inputs.some((input) => input.name === 'letter' && input.value === 'b')).toBe(true)
    expect(inputs.every((input) => input.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('gives inputRef the hidden input', async () => {
    const view = await render({ root: { name: 'letter', inputRef: { current: null } } })
    const { current } = view.current.root.inputRef
    expect(current).toBeInstanceOf(HTMLInputElement)
    expect(view.container.contains(current)).toBe(true)
  })

  it('is the control of its Field: label, name and filled', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('root').getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    const inputs = Array.from(view.container.querySelectorAll<HTMLInputElement>('input'))
    expect(inputs.some((input) => input.name === 'letter' && input.value === 'b')).toBe(true)
  })
})

describe('Listbox: the Svelte surface', () => {
  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render' })
    expect(view.get('item-a').className).toBe('on')
    expect(view.get('item-a').style.opacity).toBe('1')
    expect(view.get('item-b').tagName).toBe('LI')
    expect(view.get('item-b').getAttribute('data-seen')).toBe('false')
    press(view.get('item-b'))
    await settle()
    expect(view.get('item-a').className).toBe('off')
    expect(view.get('item-b').getAttribute('data-seen')).toBe('true')
  })

  it('binds ref on every part', async () => {
    const view = await render()
    for (const name of ['root', 'item-a', 'text-a', 'separator', 'group', 'group-label']) {
      expect(view.current.refs[name]).toBe(view.get(name))
    }
  })

  it('passes attributes and handlers on, and an author id', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { 'aria-label': 'Mine', id: 'mine', onclick },
      item: { 'data-extra': 'yes' },
    })
    expect(view.get('root').getAttribute('aria-label')).toBe('Mine')
    expect(view.get('root').id).toBe('mine')
    expect(view.get('item-a').getAttribute('data-extra')).toBe('yes')
    view.get('root').click()
    expect(onclick).toHaveBeenCalled()
  })

  it('throws for a part outside its parent', () => {
    for (const variant of ['item-outside', 'indicator-outside', 'group-label-outside']) {
      const container = document.createElement('div')
      expect(() => mount(ListboxAuditFixture, { target: container, props: { variant } })).toThrow()
    }
    errors.splice(0)
  })
})
