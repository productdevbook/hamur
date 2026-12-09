import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { REASONS, createChangeEventDetails } from '@hamur/ui-core'
import SelectAuditFixture from './fixtures/SelectAuditFixture.svelte'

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
  'label',
  'trigger',
  'value',
  'icon',
  'portal',
  'backdrop',
  'positioner',
  'popup',
  'up',
  'list',
  'down',
  'arrow',
  'separator',
  'group',
  'group-label',
  ...['a', 'b', 'c'].flatMap((letter) => [
    `item-${letter}`,
    `text-${letter}`,
    `indicator-${letter}`,
  ]),
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(NAMES.map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(SelectAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`)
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
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

describe('Select: parts', () => {
  it('renders the trigger as a combobox and the popup as a list of options', async () => {
    const view = await open()
    const trigger = view.get('trigger')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(view.get('list').getAttribute('role')).toBe('listbox')
    expect(view.get('item-a').getAttribute('role')).toBe('option')
    expect(view.get('item-a').getAttribute('aria-selected')).toBe('false')
    expect(view.get('separator').getAttribute('role')).toBe('presentation')
    expect(view.get('group').getAttribute('role')).toBe('group')
    expect(view.get('group').getAttribute('aria-labelledby')).toBe(view.get('group-label').id)
    expect(view.get('group-label').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('icon').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('up').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('up').textContent).toBe('▲')
    expect(view.get('down').textContent).toBe('▼')
    expect(view.get('up').getAttribute('data-direction')).toBe('up')
  })

  it('names the trigger by the label and closes with no popup', async () => {
    const view = await render()
    expect(view.get('trigger').getAttribute('aria-expanded')).toBe('false')
    expect(view.get('trigger').hasAttribute('data-placeholder')).toBe(true)
    expect(view.get('trigger').getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(view.query('popup')).toBeNull()
  })

  it('marks the selected item, and renders its indicator with a check mark', async () => {
    const view = await open({ root: { defaultValue: 'b' } })
    expect(view.get('item-b').getAttribute('aria-selected')).toBe('true')
    expect(view.get('item-b').hasAttribute('data-selected')).toBe(true)
    expect(view.query('indicator-a')).toBeNull()
    expect(view.get('indicator-b').textContent).toBe('✔️')
    expect(view.get('indicator-b').getAttribute('aria-hidden')).toBe('true')
  })

  it('renders the flags on the trigger', async () => {
    const view = await render({ root: { disabled: true, readOnly: true, required: true } })
    const trigger = view.get('trigger')
    expect(trigger.hasAttribute('disabled')).toBe(true)
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    expect(trigger.getAttribute('aria-readonly')).toBe('true')
    expect(trigger.getAttribute('aria-required')).toBe('true')
    expect(trigger.hasAttribute('data-readonly')).toBe(true)
  })
})

describe('Select: the value shown', () => {
  it('shows the value, and the label an items map gives it', async () => {
    const view = await render({ root: { defaultValue: 'a' } })
    expect(view.get('value').textContent).toBe('a')
    const mapped = await render({
      root: { defaultValue: 'a', items: { a: 'Apple', b: 'Banana' } },
    })
    expect(
      mapped.container.ownerDocument.querySelectorAll('[data-testid=value]')[1].textContent,
    ).toBe('Apple')
  })

  it('shows the labels of an items array, joined for a multiple select', async () => {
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

  it('shows the placeholder, as a snippet, until a value is selected', async () => {
    const view = await render({ variant: 'placeholder' })
    expect(view.get('value').textContent).toBe('Pick one')
    expect(view.get('value').hasAttribute('data-placeholder')).toBe(true)
    const string = await render({ value: { placeholder: 'Choose' } })
    expect(string.container.ownerDocument.querySelector('[data-testid=value]')).not.toBeNull()
  })

  it('formats the value with a children snippet', async () => {
    const view = await render({ variant: 'format', root: { defaultValue: 'a' } })
    expect(view.get('value').innerHTML).toContain('<b>a!</b>')
  })
})

describe('Select: value and open state', () => {
  it('selects on press, reports the value and closes', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const view = await open({ root: { onValueChange, onOpenChange } })
    press(view.get('item-b'))
    await until(() => view.get('trigger').getAttribute('aria-expanded') === 'false')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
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

  it('follows a controlled value and a controlled open state', async () => {
    const view = await render({ root: { value: 'a', open: false } })
    await view.update({ root: { value: 'c', open: true } })
    await until(() => view.query('popup') != null)
    expect(view.get('value').textContent).toBe('c')
    expect(view.get('trigger').getAttribute('aria-expanded')).toBe('true')
    await view.update({ root: { value: 'c', open: false } })
    await until(() => view.get('trigger').getAttribute('aria-expanded') === 'false')
    expect(view.get('trigger').getAttribute('aria-expanded')).toBe('false')
  })

  it('selects several items with multiple and keeps the popup open', async () => {
    const onValueChange = vi.fn()
    const view = await open({ root: { multiple: true, defaultValue: [], onValueChange } })
    press(view.get('item-a'))
    press(view.get('item-c'))
    await settle()
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])
    expect(view.get('trigger').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens with the pointer and the keyboard on the trigger', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    const trigger = view.get('trigger')
    trigger.dispatchEvent(
      Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
        pointerType: 'mouse',
      }),
    )
    trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, detail: 1 }))
    await until(() => trigger.getAttribute('aria-expanded') === 'true')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
  })

  it('does not open or select when disabled, and does not select when read only', async () => {
    const disabled = await render({ root: { disabled: true } })
    press(disabled.get('trigger'))
    await settle()
    expect(disabled.get('trigger').getAttribute('aria-expanded')).toBe('false')
    const onValueChange = vi.fn()
    const readOnly = await open({ root: { readOnly: true, onValueChange } })
    press(readOnly.query('item-b')!)
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('closes and unmounts through actionsRef', async () => {
    class Handle {
      current: any = null
    }
    const actionsRef = new Handle()
    const view = await open({ root: { actionsRef } })
    const actions = actionsRef.current
    expect(typeof actions.close).toBe('function')
    expect(typeof actions.unmount).toBe('function')
    actions.close()
    await until(() => view.get('trigger').getAttribute('aria-expanded') === 'false')
    expect(view.get('trigger').getAttribute('aria-expanded')).toBe('false')
  })

  it('calls onOpenChangeComplete after the popup opens', async () => {
    const onOpenChangeComplete = vi.fn()
    await open({ root: { onOpenChangeComplete } })
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
  })

  it('moves the highlight with the arrow keys', async () => {
    const view = await open({ root: { defaultValue: 'a' } })
    await until(() => document.activeElement === view.get('item-a'))
    expect(view.get('item-a').hasAttribute('data-highlighted')).toBe(true)
    view
      .get('item-a')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await until(() => view.get('item-b').hasAttribute('data-highlighted'))
    expect(view.get('item-b').hasAttribute('data-highlighted')).toBe(true)
    expect(view.get('item-a').hasAttribute('data-highlighted')).toBe(false)
  })
})

describe('Select: form and Field', () => {
  it('submits the value through a hidden input with the name and form', async () => {
    const view = await render({ root: { name: 'fruit', defaultValue: 'b', form: 'f' } })
    const input = view.container.querySelector<HTMLInputElement>('input[name=fruit]')!
    expect(input.value).toBe('b')
    expect(input.getAttribute('form')).toBe('f')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
  })

  it('submits each value of a multiple select', async () => {
    const view = await render({ root: { name: 'fruit', multiple: true, defaultValue: ['a', 'c'] } })
    const inputs = Array.from(view.container.querySelectorAll<HTMLInputElement>('input')).filter(
      (input) => input.name === 'fruit',
    )
    expect(inputs.map((input) => input.value)).toEqual(['a', 'c'])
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

  it('is the control of its Field: the Field label names the trigger', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: 'b' } })
    expect(view.get('trigger').getAttribute('aria-labelledby')).toBe(view.get('field-label').id)
    expect(view.get('field-label').hasAttribute('data-filled')).toBe(true)
    expect(view.container.querySelector<HTMLInputElement>('input[name=letter]')?.value).toBe('b')
    expect(view.get('trigger').id).not.toBe('')
  })

  it('takes an author id on the root as the id of the trigger', async () => {
    const view = await render({ root: { id: 'mine' } })
    expect(view.get('trigger').id).toBe('mine')
    expect(view.get('label').id).toBe('mine-label')
  })
})

describe('Select: the Svelte surface', () => {
  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render' })
    await until(() => view.query('item-a') != null)
    expect(view.get('trigger').className).toBe('open')
    expect(view.get('trigger').style.opacity).toBe('1')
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

  it('passes attributes and handlers on', async () => {
    const onclick = vi.fn()
    const view = await render({ trigger: { 'aria-label': 'Mine', onclick } })
    expect(view.get('trigger').getAttribute('aria-label')).toBe('Mine')
    press(view.get('trigger'))
    expect(onclick).toHaveBeenCalled()
  })

  it('gives useSelectRootContext the root as a store', async () => {
    let store: any
    const view = await render({
      variant: 'store',
      root: { defaultOpen: true },
      onStore: (next: unknown) => (store = next),
    })
    expect(store.state.open).toBe(true)
    expect(store.state.disabled).toBe(false)
    store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction))
    await until(() => view.get('trigger').getAttribute('aria-expanded') === 'false')
    expect(store.state.open).toBe(false)
  })

  it('throws for a part outside its parent', () => {
    for (const variant of [
      'item-outside',
      'trigger-outside',
      'indicator-outside',
      'text-outside',
      'group-label-outside',
      'positioner-outside',
    ]) {
      const container = document.createElement('div')
      expect(
        () => mount(SelectAuditFixture, { target: container, props: { variant } }),
        variant,
      ).toThrow()
    }
    errors.splice(0)
  })
})
