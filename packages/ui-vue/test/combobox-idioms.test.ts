import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Combobox } from '../src/combobox'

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
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const FRUITS = ['Apple', 'Apricot', 'Banana', 'Cherry']

const popup = (extra: VNode[] = [], listProps: Record<string, unknown> = {}) =>
  h(Combobox.Portal, { 'data-testid': 'portal' }, () =>
    h(Combobox.Positioner, { 'data-testid': 'positioner' }, () =>
      h(Combobox.Popup, { 'data-testid': 'popup' }, () => [
        h(Combobox.Empty, { 'data-testid': 'empty' }, () => 'No results'),
        h(Combobox.List, { 'data-testid': 'list', ...listProps }, (item: string) =>
          h(Combobox.Item, { key: item, value: item, 'data-testid': `item-${item}` }, () => [
            item,
            h(Combobox.ItemIndicator, { 'data-testid': `indicator-${item}` }),
          ]),
        ),
        ...extra,
      ]),
    ),
  )

const combobox = (rootProps: Record<string, unknown> = {}, before: VNode[] = []) =>
  h(Combobox.Root, { items: FRUITS, ...rootProps }, () => [
    ...before,
    h(Combobox.InputGroup, { 'data-testid': 'group' }, () => [
      h(Combobox.Input, { 'data-testid': 'input' }),
      h(Combobox.Clear, { 'data-testid': 'clear' }),
      h(Combobox.Trigger, { 'data-testid': 'trigger' }, () => [
        h(Combobox.Icon, { 'data-testid': 'icon' }),
      ]),
    ]),
    h(Combobox.Status, { 'data-testid': 'status' }, () => 'Status text'),
    popup(),
  ])

describe('Combobox: the idioms of the Combobox before the primitive', () => {
  it('renders the input, the trigger and the icon with their roles and states', async () => {
    mount(() => combobox())
    await settle()
    const input = byId('input')
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(byId('group').getAttribute('role')).toBe('group')
    const trigger = byId('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('tabindex')).toBe('-1')
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(byId('icon').tagName).toBe('SPAN')
    expect(byId('icon').getAttribute('aria-hidden')).toBe('true')
    expect(byId('icon').textContent).toBe('▼')
    expect(byId('status').getAttribute('role')).toBe('status')
    expect(document.querySelector('[role="listbox"]')).toBe(null)
  })

  it('opens a defaultOpen popup with the listbox, the options and the indicator', async () => {
    mount(() => combobox({ defaultOpen: true, defaultValue: 'Banana' }))
    await settle()
    expect(byId('input').getAttribute('aria-expanded')).toBe('true')
    expect(byId('input').hasAttribute('data-popup-open')).toBe(true)
    expect(byId('list').getAttribute('role')).toBe('listbox')
    expect(byId('item-Apple').getAttribute('role')).toBe('option')
    expect(byId('item-Banana').getAttribute('aria-selected')).toBe('true')
    expect(byId('item-Banana').hasAttribute('data-selected')).toBe(true)
    expect(byId('indicator-Banana').getAttribute('aria-hidden')).toBe('true')
    expect(byId('indicator-Banana').textContent).toBe('✔️')
    expect(document.querySelector('[data-testid="indicator-Apple"]')).toBe(null)
    expect(byId('empty').textContent).toBe('')
    expect(byId('input').getAttribute('aria-controls')).toBe(byId('list').id)
  })

  it('filters while typing and reports the change events and the models', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const onValueUpdate = vi.fn()
    const onInputValueChange = vi.fn()
    const onInputUpdate = vi.fn()
    const onOpenChange = vi.fn()
    const onOpenUpdate = vi.fn()
    mount(() =>
      combobox({
        onValueChange,
        'onUpdate:value': onValueUpdate,
        onInputValueChange,
        'onUpdate:inputValue': onInputUpdate,
        onOpenChange,
        'onUpdate:open': onOpenUpdate,
      }),
    )
    await user.click(byId('input'))
    await user.type(byId('input'), 'ap')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2))
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenUpdate).toHaveBeenCalledWith(true)
    expect(onInputValueChange.mock.calls.map((call) => call[0])).toEqual(['a', 'ap'])
    expect(onInputUpdate).toHaveBeenLastCalledWith('ap')

    await user.click(screen.getByRole('option', { name: /Apricot/ }))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('Apricot')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onValueUpdate).toHaveBeenCalledWith('Apricot')
    expect((byId('input') as HTMLInputElement).value).toBe('Apricot')
    expect(onOpenChange.mock.calls.at(-1)?.[0]).toBe(false)
    expect(onOpenUpdate).toHaveBeenLastCalledWith(false)
    expect(document.querySelector('[role="listbox"]')).toBe(null)
  })

  it('keeps a controlled value and a canceled change', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) => details.cancel())
    const onUpdate = vi.fn()
    mount(() =>
      combobox({
        value: 'Cherry',
        defaultOpen: true,
        onValueChange,
        'onUpdate:value': onUpdate,
      }),
    )
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('Cherry')
    await user.click(byId('item-Banana'))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onUpdate).not.toHaveBeenCalled()
    expect(byId('item-Cherry').getAttribute('aria-selected')).toBe('true')
  })

  it('moves the highlight with the arrow keys, reports it and commits with Enter', async () => {
    const user = userEvent.setup()
    const onItemHighlighted = vi.fn()
    const onValueChange = vi.fn()
    mount(() => combobox({ onItemHighlighted, onValueChange }))
    await user.click(byId('input'))
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('input').getAttribute('aria-expanded')).toBe('true')
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('item-Apricot').hasAttribute('data-highlighted')).toBe(true)
    expect(byId('input').getAttribute('aria-activedescendant')).toBe(byId('item-Apricot').id)
    const [value, details] = onItemHighlighted.mock.calls.at(-1)!
    expect(value).toBe('Apricot')
    expect(details.reason).toBe('keyboard')
    await user.keyboard('{Enter}')
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('Apricot')
  })

  it('gives the default slots the state, as members and not wrapped', async () => {
    const seen: Record<string, any> = {}
    const record = (name: string) => (state: any) => {
      seen[name] = state
      return name
    }
    mount(() =>
      h(Combobox.Root, { items: FRUITS, defaultOpen: true, defaultValue: 'Apple' }, () => [
        h(Combobox.Trigger, { 'data-testid': 'trigger' }, record('trigger')),
        h(Combobox.Input, { 'data-testid': 'input' }),
        h(Combobox.Clear, { keepMounted: true }, record('clear')),
        h(Combobox.Portal, null, () => h(Combobox.Positioner, null, record('positioner'))),
      ]),
    )
    await settle()
    expect(seen.trigger.open).toBe(true)
    expect(seen.trigger.disabled).toBe(false)
    expect(seen.clear.open).toBe(true)
    expect(seen.positioner.open).toBe(true)
    expect(typeof seen.positioner.side).toBe('string')
  })

  it('gives Item and ItemIndicator slots the state and Value the selected value', async () => {
    const states: Record<string, any> = {}
    mount(() =>
      h(Combobox.Root, { items: FRUITS, defaultOpen: true, defaultValue: 'Apple' }, () => [
        h(Combobox.Trigger, null, () =>
          h(Combobox.Value, null, (value: string) => `picked ${value}`),
        ),
        h(Combobox.Input),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () =>
              h(Combobox.List, null, () =>
                h(Combobox.Item, { value: 'Apple', 'data-testid': 'item' }, (state: any) => {
                  states.item = state
                  return 'Apple'
                }),
              ),
            ),
          ),
        ),
      ]),
    )
    await settle()
    expect(document.body.textContent).toContain('picked Apple')
    expect(states.item.selected).toBe(true)
    expect(states.item.disabled).toBe(false)
    expect(typeof states.item.highlighted).toBe('boolean')
  })

  it('renders the function child and the item slot of the list for each filtered item', async () => {
    mount(() =>
      h(Combobox.Root, { items: ['a', 'b', 'c'], defaultOpen: true }, () => [
        h(Combobox.Input),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () => [
              h(Combobox.List, { 'data-testid': 'fn' }, (item: string, index: number) =>
                h(Combobox.Item, { key: item, value: item }, () => `fn-${item}${index}`),
              ),
              h(
                Combobox.List,
                { 'data-testid': 'slot' },
                {
                  item: (item: string) =>
                    h(Combobox.Item, { key: item, value: item }, () => `slot-${item}`),
                },
              ),
            ]),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId('fn').textContent).toBe('fn-a0fn-b1fn-c2')
    expect(byId('slot').textContent).toBe('slot-aslot-bslot-c')
  })

  it('selects several values as chips, removes one, and submits a hidden input for each', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const container = mount(() =>
      h(
        Combobox.Root,
        {
          items: FRUITS,
          multiple: true,
          name: 'fruit',
          defaultValue: ['Apple', 'Banana'],
          onValueChange,
        },
        () => [
          h(Combobox.Chips, { 'data-testid': 'chips' }, () => [
            h(Combobox.Value, null, (value: string[]) =>
              value.map((item) =>
                h(Combobox.Chip, { key: item, 'data-testid': `chip-${item}` }, () => [
                  item,
                  h(Combobox.ChipRemove, { 'aria-label': `remove ${item}` }),
                ]),
              ),
            ),
            h(Combobox.Input, { 'data-testid': 'input' }),
          ]),
          popup(),
        ],
      ),
    )
    await settle()
    expect(byId('chips').getAttribute('role')).toBe('toolbar')
    const names = () =>
      [...container.querySelectorAll('input[type="hidden"][name="fruit"]')].map(
        (input) => (input as HTMLInputElement).value,
      )
    expect(names()).toEqual(['Apple', 'Banana'])
    await user.click(screen.getByRole('button', { name: 'remove Apple' }))
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual(['Banana'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('chip-remove-press')
    expect(names()).toEqual(['Banana'])
    expect(screen.queryByTestId('chip-Apple')).toBeNull()
  })

  it('removes the last chip with Backspace from the input and with Delete from a chip', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    mount(() =>
      h(
        Combobox.Root,
        { items: FRUITS, multiple: true, defaultValue: ['Apple', 'Banana'], onValueChange },
        () => [
          h(Combobox.Chips, null, () => [
            h(Combobox.Chip, { 'data-testid': 'chip-Apple' }, () => 'Apple'),
            h(Combobox.Chip, { 'data-testid': 'chip-Banana' }, () => 'Banana'),
            h(Combobox.Input, { 'data-testid': 'input' }),
          ]),
          popup(),
        ],
      ),
    )
    await user.click(byId('input'))
    await user.keyboard('{ArrowLeft}')
    expect(byId('chip-Banana')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(byId('chip-Apple')).toHaveFocus()
    await user.keyboard('{Delete}')
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual(['Banana'])
  })

  it('renders groups with their labels and the collection of each', async () => {
    const groups = [
      { value: 'Citrus', items: ['Orange', 'Lemon'] },
      { value: 'Berries', items: ['Strawberry'] },
    ]
    mount(() =>
      h(Combobox.Root, { items: groups, defaultOpen: true }, () => [
        h(Combobox.Input),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () =>
              h(Combobox.List, null, (group: { value: string; items: string[] }) =>
                h(Combobox.Group, { key: group.value, items: group.items }, () => [
                  h(Combobox.GroupLabel, null, () => group.value),
                  h(Combobox.Collection, null, (item: string) =>
                    h(Combobox.Item, { key: item, value: item }, () => item),
                  ),
                  h(Combobox.Separator, { 'data-testid': `sep-${group.value}` }),
                ]),
              ),
            ),
          ),
        ),
      ]),
    )
    await settle()
    const [citrus, berries] = screen.getAllByRole('group')
    expect(citrus).toHaveAttribute('aria-labelledby', screen.getByText('Citrus').id)
    expect(citrus.querySelectorAll('[role="option"]')).toHaveLength(2)
    expect(berries.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(byId('sep-Citrus').tagName).toBe('DIV')
  })

  it('shows the empty message and the live region when nothing matches', async () => {
    const user = userEvent.setup()
    mount(() => combobox())
    await user.click(byId('input'))
    await user.type(byId('input'), 'zzz')
    await settle()
    expect(byId('empty').textContent).toBe('No results')
    expect(byId('list').hasAttribute('data-empty')).toBe(true)
    expect(byId('popup').hasAttribute('data-empty')).toBe(true)
  })

  it('clears the value with Clear, which shows only while there is something to clear', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    mount(() => combobox({ defaultValue: 'Apple', onValueChange }))
    await settle()
    expect(byId('clear')).toBeTruthy()
    expect(byId('clear').hasAttribute('data-visible')).toBe(true)
    await user.click(byId('clear'))
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    await vi.waitFor(() => expect(document.querySelector('[data-testid="clear"]')).toBe(null))
  })

  it('opens from the trigger and labels it', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Combobox.Root, { items: FRUITS }, () => [
        h(Combobox.Label, { 'data-testid': 'label' }, () => 'Fruit'),
        h(Combobox.Trigger, { 'data-testid': 'trigger' }, () => 'Pick'),
        popup(),
      ]),
    )
    await user.click(byId('trigger'))
    await settle()
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('true')
    expect(byId('trigger').hasAttribute('data-popup-open')).toBe(true)
    expect(byId('label').id).not.toBe('')
    expect(byId('trigger').getAttribute('aria-labelledby')).toContain(byId('label').id)
  })

  it('puts the input inside the popup and makes the trigger the combobox', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Combobox.Root, { items: FRUITS }, () => [
        h(Combobox.Trigger, { 'data-testid': 'trigger' }, () => 'Pick'),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, { 'data-testid': 'popup' }, () => [
              h(Combobox.Input, { 'data-testid': 'input' }),
              h(Combobox.List, null, (item: string) =>
                h(Combobox.Item, { key: item, value: item }, () => item),
              ),
            ]),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId('trigger').getAttribute('role')).toBe('combobox')
    expect(byId('trigger').getAttribute('aria-haspopup')).toBe('dialog')
    await user.click(byId('trigger'))
    await settle()
    expect(byId('popup').getAttribute('role')).toBe('dialog')
    await user.click(screen.getByRole('option', { name: 'Banana' }))
    await settle()
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('false')
  })

  it('exposes the input element, takes inputRef and render, and class and style as functions', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const instance = ref<{ $el: HTMLElement } | null>(null)
    mount(() =>
      h(Combobox.Root, { items: FRUITS, defaultOpen: true, inputRef }, () => [
        h(Combobox.Input, {
          ref: instance,
          'data-testid': 'input',
          className: (state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed'),
          style: (state: { open: boolean }) => ({ opacity: state.open ? '0.5' : '1' }),
        }),
        h(Combobox.Trigger, {
          'data-testid': 'trigger',
          nativeButton: false,
          render: (props: Record<string, unknown>) => h('span', { ...props, 'data-wrapped': '' }),
        }),
        popup(),
      ]),
    )
    await settle()
    expect(byId('input').classList.contains('is-open')).toBe(true)
    expect(byId('input').style.opacity).toBe('0.5')
    expect(instance.value?.$el).toBe(byId('input'))
    expect(byId('trigger').tagName).toBe('SPAN')
    expect(byId('trigger').hasAttribute('data-wrapped')).toBe(true)
    expect(inputRef.current).toBe(document.querySelector('input[aria-hidden="true"]'))
  })

  it('submits the selected value with a form, validates required and joins the Field', async () => {
    const user = userEvent.setup()
    const submitted = vi.fn()
    mount(() =>
      h(Form, { onSubmit: submitted }, () => [
        h(Field.Root, { name: 'fruit' }, () => [
          h(Combobox.Root, { items: FRUITS, required: true }, () => [
            h(Combobox.Input, { 'data-testid': 'input' }),
            h(Field.Error, { 'data-testid': 'error', match: 'valueMissing' }, () => 'Required'),
            popup(),
          ]),
        ]),
        h('button', { type: 'submit', 'data-testid': 'submit' }, 'Submit'),
      ]),
    )
    await settle()
    const hidden = document.querySelector('input[aria-hidden="true"]') as HTMLInputElement
    expect(hidden.name).toBe('fruit')
    expect(hidden.required).toBe(true)
    await user.click(byId('submit'))
    await settle()
    expect(byId('input').getAttribute('aria-invalid')).toBe('true')
    expect(byId('error').textContent).toBe('Required')
  })

  it('builds a collection with createItems and filters it with useFilter', async () => {
    const user = userEvent.setup()
    const items = Combobox.createItems(
      [
        { id: 1, name: 'Alpha' },
        { id: 2, name: 'Beta' },
      ],
      { getValue: (item) => item.id, getLabel: (item) => item.name },
    )
    const filter = Combobox.useFilter()
    expect(filter.contains('Alpha', 'alp')).toBe(true)
    mount(() =>
      h(Combobox.Root, { items }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () =>
              h(Combobox.List, null, (item: { id: number; name: string }) =>
                h(Combobox.Item, { key: item.id, value: item.id }, () => item.name),
              ),
            ),
          ),
        ),
      ]),
    )
    await user.click(byId('input'))
    await user.type(byId('input'), 'be')
    await settle()
    expect(screen.getAllByRole('option')).toHaveLength(1)
    expect(screen.getByRole('option')).toHaveTextContent('Beta')
  })

  it('throws the missing context messages', () => {
    const throws = (render: () => VNode) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const container = document.createElement('div')
      const app = createApp({ render })
      let message = ''
      app.config.errorHandler = (caught) => {
        message = (caught as Error).message
      }
      try {
        app.mount(container)
      } catch (caught) {
        message = (caught as Error).message
      }
      app.unmount()
      error.mockRestore()
      warn.mockRestore()
      return message
    }
    expect(throws(() => h(Combobox.Input))).toBe(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    )
    expect(throws(() => h(Combobox.Root, null, () => h(Combobox.ItemIndicator)))).toContain(
      'ComboboxItemContext is missing',
    )
    expect(throws(() => h(Combobox.Root, null, () => h(Combobox.GroupLabel)))).toContain(
      'ComboboxGroupContext is missing',
    )
  })

  it('renders on the server and hydrates without a mismatch', async () => {
    const render = () =>
      h(Combobox.Root, { items: FRUITS, defaultValue: 'Banana', name: 'fruit' }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        h(Combobox.Trigger, { 'data-testid': 'trigger' }, () => 'open'),
        popup(),
      ])
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="combobox"')
    expect(html).toContain('value="Banana"')
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = html
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(byId('input').getAttribute('role')).toBe('combobox')
  })

  it('keeps the page scrollable for a closed multiple combobox that renders again', async () => {
    document.body.removeAttribute('style')
    const tick = ref(0)
    mount(() => {
      void tick.value
      return h(Combobox.Root, { multiple: true, value: [] }, () => [
        h(Combobox.Input),
        h(Combobox.Portal, null, () => h(Combobox.Positioner)),
      ])
    })
    tick.value += 1
    await settle()
    expect(document.body.style.overflowY).not.toBe('hidden')
  })
})
