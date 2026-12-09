import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { REASONS, createChangeEventDetails } from '@hamur/ui-core'
import ComboboxAuditFixture from './fixtures/ComboboxAuditFixture.svelte'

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
  ...['a', 'b', 'c'].flatMap((letter) => [`item-${letter}`, `indicator-${letter}`]),
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const letters: string[] = props.letters ?? ['a', 'b', 'c']
  const refs = Object.fromEntries(
    [
      ...NAMES,
      'chips',
      ...letters.flatMap((letter) => [
        `item-${letter}`,
        `indicator-${letter}`,
        `chip-${letter}`,
        `remove-${letter}`,
      ]),
    ].map((name) => [name, null]),
  )
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(ComboboxAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    query,
    get: (id: string) => query(id)!,
    input: () => query('input') as HTMLInputElement,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const open = async (props: Record<string, any> = {}) => {
  const view = await render({ ...props, root: { defaultOpen: true, ...props.root } })
  await until(() => view.query('popup') != null || view.query('item-a') != null)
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

describe('Combobox: parts', () => {
  it('renders the input as a combobox and the popup as a list of options', async () => {
    const view = await open()
    const input = view.input()
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('aria-controls')).toBe(view.get('list').id)
    expect(input.hasAttribute('data-popup-open')).toBe(true)
    expect(view.get('list').getAttribute('role')).toBe('listbox')
    expect(view.get('item-a').getAttribute('role')).toBe('option')
    expect(view.get('item-a').getAttribute('aria-selected')).toBe('false')
    expect(view.get('separator').getAttribute('role')).toBe('presentation')
    expect(view.get('group-input').getAttribute('role')).toBe('group')
    expect(view.get('icon').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('icon').textContent).toBe('▼')
    expect(view.get('status').getAttribute('role')).toBe('status')
    expect(view.get('status').getAttribute('aria-live')).toBe('polite')
    expect(view.get('empty').getAttribute('role')).toBe('status')
    expect(view.get('arrow').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('trigger').tagName).toBe('BUTTON')
    expect(view.get('trigger').getAttribute('tabindex')).toBe('-1')
  })

  it('names the trigger by its label when the input is in the popup', async () => {
    const view = await render({ variant: 'popup-input' })
    expect(view.get('trigger').getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(view.get('label').id).not.toBe('')
  })

  it('closes with no popup, and the trigger flags it', async () => {
    const view = await render()
    expect(view.input().getAttribute('aria-expanded')).toBe('false')
    expect(view.query('popup')).toBeNull()
    expect(view.get('trigger').getAttribute('aria-expanded')).toBe('false')
    expect(view.get('trigger').hasAttribute('data-popup-open')).toBe(false)
  })

  it('marks the selected item, and renders its indicator with a check mark', async () => {
    const view = await open({ root: { defaultValue: 'b' } })
    expect(view.get('item-b').getAttribute('aria-selected')).toBe('true')
    expect(view.get('item-b').hasAttribute('data-selected')).toBe(true)
    expect(view.query('indicator-a')).toBeNull()
    expect(view.get('indicator-b').textContent).toBe('✔️')
    expect(view.get('indicator-b').getAttribute('aria-hidden')).toBe('true')
  })

  it('renders the flags on the input, the trigger and the group', async () => {
    const view = await render({ root: { disabled: true, readOnly: true, required: true } })
    const input = view.input()
    expect(input.hasAttribute('disabled')).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
    expect(input.getAttribute('aria-readonly')).toBe('true')
    expect(input.hasAttribute('data-readonly')).toBe(true)
    expect(view.get('trigger').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('group-input').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('group-input').hasAttribute('data-readonly')).toBe(true)
  })

  it('takes the input in the popup, and the trigger as the combobox', async () => {
    const view = await render({ variant: 'popup-input', root: { defaultOpen: true } })
    await until(() => view.query('popup') != null)
    const trigger = view.get('trigger')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(view.get('popup').contains(view.get('input'))).toBe(true)
    expect(view.get('popup').getAttribute('role')).toBe('dialog')
  })

  it('renders grouped items labelled by their group label', async () => {
    const view = await render({ variant: 'groups', root: { defaultOpen: true } })
    await until(() => view.query('item-c') != null)
    const group = view.get('group-F')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe(view.get('label-F').id)
    expect(group.contains(view.get('item-b'))).toBe(true)
    expect(view.get('group-V').contains(view.get('item-c'))).toBe(true)
    expect(view.get('label-F').getAttribute('aria-hidden')).toBe('true')
  })

  it('gives items rendered without `items` ids from their positions, and highlights them', async () => {
    const view = await render({ variant: 'plain', root: { defaultOpen: true } })
    await until(() => view.query('item-c') != null)
    await until(() => view.get('item-a').id !== '')
    expect(view.get('item-a').id).toBe(`${view.input().id}-0`)
    expect(view.get('item-c').id).toBe(`${view.input().id}-2`)
    view.input().focus()
    key(view.input(), 'ArrowDown')
    await until(() => view.get('item-a').hasAttribute('data-highlighted'))
    expect(view.input().getAttribute('aria-activedescendant')).toBe(view.get('item-a').id)
    key(view.input(), 'ArrowDown')
    await until(() => view.get('item-b').hasAttribute('data-highlighted'))
    expect(view.input().getAttribute('aria-activedescendant')).toBe(view.get('item-b').id)
  })

  it('renders rows with the row role', async () => {
    const view = await render({ variant: 'row', root: { defaultOpen: true } })
    await until(() => view.query('row') != null)
    expect(view.get('row').getAttribute('role')).toBe('row')
    expect(view.get('list').getAttribute('role')).toBe('grid')
    expect(view.get('item-a').getAttribute('role')).toBe('gridcell')
  })
})

describe('Combobox: the value shown', () => {
  it('shows the value of a selection', async () => {
    const view = await render({ root: { defaultValue: 'a' } })
    expect(view.get('value').textContent).toBe('a')
  })

  it('shows the labels of an items array', async () => {
    const view = await render({
      root: {
        multiple: true,
        defaultValue: ['a', 'b'],
        items: [
          { value: 'a', label: 'Apple' },
          { value: 'b', label: 'Banana' },
        ],
      },
    })
    expect(view.get('value').textContent).toBe('Apple, Banana')
  })

  it('shows the placeholder, as a snippet or a string, until a value is selected', async () => {
    const view = await render({ variant: 'placeholder' })
    expect(view.get('trigger').textContent).toBe('Pick one')
    const string = await render({ variant: 'string-placeholder' })
    const trigger = string.container.querySelector<HTMLElement>('[data-testid=trigger]')!
    expect(trigger.textContent).toBe('Choose')
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
  })

  it('formats the value with a children snippet', async () => {
    const view = await render({ variant: 'format', root: { defaultValue: 'a' } })
    expect(view.get('value').innerHTML).toContain('<b>a!</b>')
  })
})

describe('Combobox: value, input value and open state', () => {
  it('filters the items as the input value changes, reporting it', async () => {
    const onInputValueChange = vi.fn()
    const view = await render({ letters: ['apple', 'banana'], root: { onInputValueChange } })
    type(view.input(), 'an')
    await until(() => view.query('item-banana') != null)
    expect(view.input().getAttribute('aria-expanded')).toBe('true')
    expect(onInputValueChange.mock.calls[0][0]).toBe('an')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(view.get('status')).toBeTruthy()
  })

  it('shows the empty state when nothing matches', async () => {
    const view = await render()
    type(view.input(), 'zzz')
    await until(() => view.query('list')?.hasAttribute('data-empty') ?? false)
    expect(view.get('list').hasAttribute('data-empty')).toBe(true)
    const text = () => view.get('empty').textContent!.replace(/\u2060/g, '')
    expect(text()).toBe('Nothing')
    type(view.input(), 'a')
    await until(() => text() === '')
    expect(text()).toBe('')
  })

  it('selects on press, reports the value, fills the input and closes', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const view = await open({ root: { onValueChange, onOpenChange } })
    press(view.get('item-b'))
    await until(() => view.input().getAttribute('aria-expanded') === 'false')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(view.input().value).toBe('b')
    expect(view.get('value').textContent).toBe('b')
  })

  it('keeps the old value when the change is canceled', async () => {
    const view = await open({
      root: { defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    press(view.get('item-b'))
    await settle()
    expect(view.get('value').textContent).toBe('a')
  })

  it('follows a controlled value, input value and open state', async () => {
    const view = await render({ root: { value: 'a', open: false, inputValue: '' } })
    await view.update({ root: { value: 'c', open: true, inputValue: 'c' } })
    await until(() => view.query('popup') != null)
    expect(view.get('value').textContent).toBe('c')
    expect(view.input().value).toBe('c')
    expect(view.input().getAttribute('aria-expanded')).toBe('true')
    await view.update({ root: { value: 'c', open: false, inputValue: 'c' } })
    await until(() => view.input().getAttribute('aria-expanded') === 'false')
    expect(view.input().getAttribute('aria-expanded')).toBe('false')
  })

  it('starts from defaultInputValue', async () => {
    const view = await render({ root: { defaultInputValue: 'ab' } })
    expect(view.input().value).toBe('ab')
  })

  it('selects several items with multiple and keeps the popup open', async () => {
    const onValueChange = vi.fn()
    const view = await open({ root: { multiple: true, defaultValue: [], onValueChange } })
    press(view.get('item-a'))
    press(view.get('item-c'))
    await settle()
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])
    expect(view.input().getAttribute('aria-expanded')).toBe('true')
  })

  it('opens from the trigger and an input press, and ignores the input press with openOnInputClick off', async () => {
    const view = await render()
    press(view.get('trigger'))
    await until(() => view.input().getAttribute('aria-expanded') === 'true')
    expect(view.input().getAttribute('aria-expanded')).toBe('true')
    const closed = await render({ root: { openOnInputClick: false } })
    const input = closed.container.querySelector<HTMLInputElement>('[data-testid=input]')!
    press(input)
    await settle()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    type(input, 'a')
    await until(() => input.getAttribute('aria-expanded') === 'true')
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })

  it('does not open or select when disabled, and does not select when read only', async () => {
    const disabled = await render({ root: { disabled: true } })
    press(disabled.get('trigger'))
    await settle()
    expect(disabled.input().getAttribute('aria-expanded')).toBe('false')
    const onValueChange = vi.fn()
    const readOnly = await open({ root: { readOnly: true, onValueChange } })
    press(readOnly.query('item-b')!)
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('closes through actionsRef', async () => {
    class Handle {
      current: any = null
    }
    const actionsRef = new Handle()
    const view = await open({ root: { actionsRef } })
    const actions = actionsRef.current
    expect(typeof actions.close).toBe('function')
    expect(typeof actions.unmount).toBe('function')
    actions.close()
    await until(() => view.input().getAttribute('aria-expanded') === 'false')
    expect(view.input().getAttribute('aria-expanded')).toBe('false')
  })

  it('calls onOpenChangeComplete after the popup opens', async () => {
    const onOpenChangeComplete = vi.fn()
    await open({ root: { onOpenChangeComplete } })
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
  })

  it('highlights with the arrow keys, reports it, and selects the highlighted item with Enter', async () => {
    const onItemHighlighted = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({ root: { onItemHighlighted, onValueChange } })
    view.input().focus()
    key(view.input(), 'ArrowDown')
    await until(() => view.query('item-a')?.hasAttribute('data-highlighted') ?? false)
    expect(view.input().getAttribute('aria-activedescendant')).toBe(view.get('item-a').id)
    key(view.input(), 'ArrowDown')
    await until(() => view.get('item-b').hasAttribute('data-highlighted'))
    expect(onItemHighlighted.mock.calls.at(-1)![0]).toBe('b')
    expect(onItemHighlighted.mock.calls.at(-1)![1].reason).toBe('keyboard')
    key(view.input(), 'Enter')
    await until(() => onValueChange.mock.calls.length > 0)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(view.input().value).toBe('b')
  })

  it('highlights the first match with autoHighlight', async () => {
    const view = await render({ root: { autoHighlight: true } })
    type(view.input(), 'b')
    await until(() => view.query('item-b')?.hasAttribute('data-highlighted') ?? false)
    expect(view.get('item-b').hasAttribute('data-highlighted')).toBe(true)
  })

  it('clears the selection with the Clear button', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'a', onValueChange } })
    await until(() => view.get('clear').hasAttribute('data-visible'))
    expect(view.get('clear').textContent).toBe('x')
    press(view.get('clear'))
    await until(() => onValueChange.mock.calls.length > 0)
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(view.input().value).toBe('')
  })

  it('turns the filter off with filter={null}', async () => {
    const view = await render({ root: { filter: null, defaultOpen: true } })
    type(view.input(), 'zzz')
    await settle()
    expect(view.query('item-a')).not.toBeNull()
  })

  it('limits the list', async () => {
    const view = await open({ root: { limit: 2 } })
    expect(view.query('item-a')).not.toBeNull()
    expect(view.query('item-c')).toBeNull()
  })
})

describe('Combobox: chips', () => {
  it('adds a chip for each selected item and removes it with its remove button', async () => {
    const onValueChange = vi.fn()
    const view = await render({ variant: 'chips', root: { defaultOpen: true, onValueChange } })
    await until(() => view.query('item-c') != null)
    press(view.get('item-a'))
    press(view.get('item-c'))
    await until(() => view.query('chip-c') != null)
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])
    expect(view.get('chips').getAttribute('role')).toBe('toolbar')
    expect(view.get('chip-a').textContent).toContain('a')
    expect(view.get('chip-a').getAttribute('tabindex')).toBe('-1')
    press(view.get('remove-a'))
    await until(() => view.query('chip-a') == null)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['c'])
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('chip-remove-press')
  })

  it('removes a chip with Backspace from the input', async () => {
    const view = await render({ variant: 'chips', root: { defaultValue: ['a', 'b'] } })
    view.input().focus()
    key(view.input(), 'Backspace')
    await until(() => view.query('chip-b') == null)
    expect(view.query('chip-b')).toBeNull()
    expect(view.query('chip-a')).not.toBeNull()
  })

  it('submits each value of a multiple combobox', async () => {
    const view = await render({
      variant: 'chips',
      root: { name: 'fruit', defaultValue: ['a', 'c'] },
    })
    const inputs = Array.from(view.container.querySelectorAll<HTMLInputElement>('input')).filter(
      (input) => input.name === 'fruit',
    )
    expect(inputs.map((input) => input.value)).toEqual(['a', 'c'])
  })
})

describe('Combobox: form and Field', () => {
  it('submits the value through a hidden input with the name and form', async () => {
    const view = await render({ root: { name: 'fruit', defaultValue: 'b', form: 'f' } })
    const input = view.container.querySelector<HTMLInputElement>('input[name=fruit]')!
    expect(input.value).toBe('b')
    expect(input.getAttribute('form')).toBe('f')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    expect(view.input().hasAttribute('name')).toBe(false)
  })

  it('gives inputRef the hidden input and sets autoComplete and required', async () => {
    const view = await render({
      root: { name: 'fruit', autoComplete: 'country', required: true, inputRef: { current: null } },
    })
    const { current } = view.current.root.inputRef
    expect(current).toBeInstanceOf(HTMLInputElement)
    expect(current.getAttribute('autocomplete')).toBe('country')
    expect(current.required).toBe(true)
  })

  it('is the control of its Field: the Field label names the input', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: 'b' } })
    expect(view.input().getAttribute('aria-labelledby')).toBe(view.get('field-label').id)
    expect(view.get('field-label').hasAttribute('data-filled')).toBe(true)
    expect(view.container.querySelector<HTMLInputElement>('input[name=letter]')?.value).toBe('b')
  })

  it('takes an author id on the root as the id of the input and the list', async () => {
    const view = await open({ root: { id: 'mine' } })
    expect(view.input().id).toBe('mine')
    expect(view.get('list').id).not.toBe('')
    expect(view.input().getAttribute('aria-controls')).toBe(view.get('list').id)
    expect(view.get('item-a').id).not.toBe('')
    expect(view.input().getAttribute('aria-activedescendant') ?? '').not.toBe('x')
  })
})

describe('Combobox: the Svelte surface', () => {
  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render' })
    await until(() => view.query('item-a') != null)
    expect(view.input().className).toBe('open')
    expect(view.input().style.opacity).toBe('1')
    expect(view.get('item-a').className).toBe('on')
    expect(view.get('item-b').tagName).toBe('LI')
    expect(view.get('item-b').getAttribute('data-seen')).toBe('false')
  })

  it('binds ref on every part', async () => {
    const view = await open({ root: { defaultValue: 'a' } })
    for (const name of NAMES) {
      if (name.startsWith('indicator-') && name !== 'indicator-a') continue
      expect(view.current.refs[name], name).toBe(view.get(name))
    }
  })

  it('binds ref on the chips, chip and remove parts', async () => {
    const view = await render({ variant: 'chips', root: { defaultValue: ['a'] } })
    expect(view.current.refs.chips).toBe(view.get('chips'))
    expect(view.current.refs['chip-a']).toBe(view.get('chip-a'))
    expect(view.current.refs['remove-a']).toBe(view.get('remove-a'))
  })

  it('passes attributes and handlers on', async () => {
    const onclick = vi.fn()
    const view = await render({ input: { 'aria-label': 'Mine', onclick } })
    expect(view.input().getAttribute('aria-label')).toBe('Mine')
    press(view.input())
    expect(onclick).toHaveBeenCalled()
  })

  it('gives useComboboxRootContext the root as a store', async () => {
    let store: any
    const view = await render({
      variant: 'store',
      root: { defaultOpen: true },
      onStore: (next: unknown) => (store = next),
    })
    expect(store.state.open).toBe(true)
    store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction))
    await until(() => view.input().getAttribute('aria-expanded') === 'false')
    expect(store.state.open).toBe(false)
  })

  it('throws for a part outside its parent', () => {
    for (const variant of ['item-outside', 'input-outside', 'trigger-outside', 'popup-outside']) {
      const container = document.createElement('div')
      expect(
        () => mount(ComboboxAuditFixture, { target: container, props: { variant } }),
        variant,
      ).toThrow()
    }
    errors.splice(0)
  })
})

describe('Combobox: closed instances', () => {
  it('adds no document listener for 100 closed comboboxes, and the first trigger press opens one', async () => {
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
    expect(own(7, 'input').getAttribute('aria-expanded')).toBe('true')
    expect(own(8, 'input').getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelectorAll('[data-testid=popup]')).toHaveLength(1)
    added.mockRestore()
  })
})
