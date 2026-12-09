import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AutocompleteAuditFixture from './fixtures/AutocompleteAuditFixture.svelte'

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

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  await tick()
}

const NAMES = [
  'group-input',
  'input',
  'clear',
  'trigger',
  'icon',
  'portal',
  'backdrop',
  'positioner',
  'popup',
  'status',
  'empty',
  'list',
  'separator',
  'arrow',
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(NAMES.map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(AutocompleteAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    query,
    get: (id: string) => query(id)!,
    input: () => query('input') as HTMLInputElement,
  }
}

const open = async (props: Record<string, any> = {}) => {
  const view = await render({ ...props, root: { defaultOpen: true, ...props.root } })
  await until(() => view.query('popup') != null)
  return view
}

const press = (element: Element) => {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

const type = (input: HTMLInputElement, text: string) => {
  input.focus()
  input.value = text
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }),
  )
}

const key = (element: Element, name: string) =>
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))

describe('Autocomplete: parts', () => {
  it('renders the input as a combobox with a list of options that are not selectable', async () => {
    const view = await open()
    const input = view.input()
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(view.get('list').getAttribute('role')).toBe('listbox')
    expect(view.get('item-apple').getAttribute('role')).toBe('option')
    expect(view.get('item-apple').hasAttribute('aria-selected')).toBe(false)
    expect(view.get('separator').getAttribute('role')).toBe('presentation')
    expect(view.get('group-input').getAttribute('role')).toBe('group')
    expect(view.get('icon').textContent).toBe('▼')
    expect(view.get('status').getAttribute('role')).toBe('status')
    expect(view.get('empty').getAttribute('role')).toBe('status')
    expect(view.get('trigger').tagName).toBe('BUTTON')
  })

  it('renders grouped items labelled by their group label', async () => {
    const view = await render({ variant: 'groups', root: { defaultOpen: true } })
    await until(() => view.query('item-carrot') != null)
    const group = view.get('group-F')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe(view.get('label-F').id)
    expect(group.contains(view.get('item-apricot'))).toBe(true)
  })
})

describe('Autocomplete: value', () => {
  it('filters by the typed value, reports it, and shows it in Value', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    type(view.input(), 'ap')
    await until(() => view.query('item-apricot') != null)
    expect(view.query('item-banana')).toBeNull()
    expect(onValueChange.mock.calls[0][0]).toBe('ap')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(view.get('value').textContent).toBe('ap')
  })

  it('starts from defaultValue and follows a controlled value', async () => {
    const view = await render({ root: { defaultValue: 'ban' } })
    expect(view.input().value).toBe('ban')
    expect(view.get('value').textContent).toBe('ban')
    const controlled = await render({ root: { value: 'apr' } })
    expect(controlled.container.querySelector<HTMLInputElement>('input')!.value).toBe('apr')
  })

  it('does not open on an input press by default, and opens on one with openOnInputClick', async () => {
    const view = await render()
    press(view.input())
    await settle()
    expect(view.input().getAttribute('aria-expanded')).toBe('false')
    const opens = await render({ root: { openOnInputClick: true } })
    const input = opens.container.querySelector<HTMLInputElement>('input')!
    press(input)
    await until(() => input.getAttribute('aria-expanded') === 'true')
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })

  it('fills the input with the pressed item and closes', async () => {
    const onValueChange = vi.fn()
    const view = await open({ root: { onValueChange } })
    press(view.get('item-banana'))
    await until(() => view.input().getAttribute('aria-expanded') === 'false')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('banana')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('item-press')
    expect(view.input().value).toBe('banana')
  })

  it('shows the highlighted item inline with mode="both" and keeps the typed query', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { mode: 'both', onValueChange } })
    type(view.input(), 'ap')
    await until(() => view.query('item-apricot') != null)
    key(view.input(), 'ArrowDown')
    await until(() => view.input().value === 'apple')
    expect(view.input().value).toBe('apple')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('ap')
  })

  it('does not filter with mode="none"', async () => {
    const view = await render({ root: { mode: 'none' } })
    type(view.input(), 'zzz')
    await until(() => view.input().getAttribute('aria-expanded') === 'true')
    expect(view.query('item-apple')).not.toBeNull()
  })

  it('clears the input with the Clear button', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'ban', onValueChange } })
    await until(() => view.get('clear').hasAttribute('data-visible'))
    press(view.get('clear'))
    await until(() => onValueChange.mock.calls.length > 0)
    expect(onValueChange.mock.calls[0][0]).toBe('')
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(view.input().value).toBe('')
  })

  it('submits the input value with the name', async () => {
    const view = await render({ root: { name: 'query', defaultValue: 'ap' } })
    const named = view.container.querySelectorAll<HTMLInputElement>('input[name=query]')
    expect(named).toHaveLength(1)
    expect(named[0]!.value).toBe('ap')
  })

  it('is the control of its Field', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: 'q' } })
    expect(view.input().getAttribute('aria-labelledby')).toBe(view.get('field-label').id)
    expect(view.get('field-label').hasAttribute('data-filled')).toBe(true)
  })
})

describe('Autocomplete: the Svelte surface', () => {
  it('binds ref on every part', async () => {
    const view = await open()
    for (const name of NAMES) expect(view.current.refs[name], name).toBe(view.get(name))
  })

  it('throws for a part outside its parent', () => {
    for (const variant of ['item-outside', 'input-outside']) {
      const container = document.createElement('div')
      expect(
        () => mount(AutocompleteAuditFixture, { target: container, props: { variant } }),
        variant,
      ).toThrow()
    }
    errors.splice(0)
  })
})

describe('Autocomplete: closed instances', () => {
  it('adds no document listener for 100 closed autocompletes, and the first trigger press opens one', async () => {
    await render()
    const added = vi.spyOn(document, 'addEventListener')
    const views: Awaited<ReturnType<typeof render>>[] = []
    for (let index = 0; index < 100; index += 1) views.push(await render())
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelectorAll('[data-testid=popup]')).toHaveLength(0)
    const own = (index: number, id: string) =>
      views[index]!.container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
    press(own(7, 'trigger'))
    await until(() => own(7, 'input').getAttribute('aria-expanded') === 'true')
    expect(added.mock.calls.length).toBeGreaterThan(0)
    expect(own(8, 'input').getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelectorAll('[data-testid=popup]')).toHaveLength(1)
    added.mockRestore()
  })
})
