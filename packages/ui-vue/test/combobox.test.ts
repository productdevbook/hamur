import { Teleport, createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { Component } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'

import { Autocomplete } from '../src/autocomplete'
import { Combobox } from '../src/combobox'
import { BubblingPortal } from './bubblingPortal'

describe('Combobox.Root props', () => {
  it('leaves keepHighlight and submitOnItemClick to Autocomplete.Root, as upstream does', () => {
    expect(Combobox.Root.props).not.toHaveProperty('keepHighlight')
    expect(Combobox.Root.props).not.toHaveProperty('submitOnItemClick')
    expect(Autocomplete.Root.props).toHaveProperty('keepHighlight')
    expect(Autocomplete.Root.props).toHaveProperty('submitOnItemClick')
  })
})

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(root: Component | (() => any)) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(typeof root === 'function' ? { render: root } : root)
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

const FRUITS = ['Apple', 'Apricot', 'Banana', 'Cherry']
const isJSDOM = /jsdom/.test(window.navigator.userAgent)

function popup(extra: any[] = []) {
  return h(Combobox.Portal, null, () =>
    h(Combobox.Positioner, null, () =>
      h(Combobox.Popup, null, () => [
        h(Combobox.List, null, (item: string) =>
          h(Combobox.Item, { key: item, value: item }, () => item),
        ),
        ...extra,
      ]),
    ),
  )
}

function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: value.slice(-1), inputType: 'insertText' }),
  )
}

describe('Combobox', () => {
  it('filters the items as the user types and reports the selection through the events', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const onInputValueChange = vi.fn()
    const onUpdateValue = vi.fn()
    mount(() =>
      h(
        Combobox.Root,
        {
          items: FRUITS,
          onValueChange,
          onInputValueChange,
          'onUpdate:value': onUpdateValue,
        },
        () => [h(Combobox.Input, { 'data-testid': 'input' }), popup()],
      ),
    )

    const input = screen.getByTestId('input') as HTMLInputElement
    await user.click(input)
    await user.type(input, 'ap')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2))

    await user.click(screen.getByRole('option', { name: 'Apricot' }))
    await waitFor(() => expect(input).toHaveValue('Apricot'))
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('Apricot')
    expect(onUpdateValue).toHaveBeenCalledWith('Apricot')
    expect(onInputValueChange.mock.calls.map((call) => call[0])).toContain('Apricot')
  })

  it('filters by the last of several inputs typed in one task', async () => {
    const onInputValueChange = vi.fn()
    mount(() =>
      h(Combobox.Root, { items: FRUITS, onInputValueChange }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        popup(),
      ]),
    )
    const input = screen.getByTestId('input') as HTMLInputElement
    input.focus()

    // No render runs between the inputs: each handler reads the state the previous one wrote.
    type(input, 'a')
    type(input, 'ap')
    type(input, 'apr')
    expect(onInputValueChange.mock.calls.map((call) => call[0])).toEqual(['a', 'ap', 'apr'])

    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    expect(screen.getByRole('option')).toHaveTextContent('Apricot')
    expect(input).toHaveValue('apr')
  })

  it('shows the value the combobox holds again when a controlled input value is rejected', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Combobox.Root, { items: FRUITS, inputValue: 'fixed' }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        popup(),
      ]),
    )
    const input = screen.getByTestId('input') as HTMLInputElement
    await user.click(input)
    await user.keyboard('x')
    await nextTick()
    expect(input).toHaveValue('fixed')
  })

  it('renders the function child of the list once for each item, and a plain child as it is', async () => {
    mount(() =>
      h(Combobox.Root, { items: ['a', 'b'], defaultOpen: true }, () => [
        h(Combobox.Input),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () => [
              h(Combobox.List, { 'data-testid': 'closed' }, (item: string) =>
                h(Combobox.Item, { key: item, value: item }, () => `closed-${item}`),
              ),
              h(Combobox.List, { 'data-testid': 'plain' }, () => [
                h(Combobox.Item, { value: 'x' }, () => 'plain-x'),
              ]),
            ]),
          ),
        ),
      ]),
    )

    await waitFor(() => expect(screen.getByTestId('closed')).toBeInTheDocument())
    expect(screen.getByTestId('closed').children).toHaveLength(2)
    expect(screen.getByTestId('closed')).toHaveTextContent('closed-aclosed-b')
    expect(screen.getByTestId('plain').children).toHaveLength(1)
  })

  it('keeps the list when a press lands in a portal node inside the popup', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Combobox.Root, { items: FRUITS, defaultOpen: true }, () => [
        h(Combobox.Input),
        popup([h(BubblingPortal, null, () => h('div', 'Portalled content'))]),
      ]),
    )
    await waitFor(() => expect(screen.getByText('Portalled content')).toBeInTheDocument())
    await user.click(screen.getByText('Portalled content'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('does not navigate the list from a control teleported out of the popup', async () => {
    const activeIndex = ref<number | null>(null)
    mount(() =>
      h(
        Combobox.Root,
        {
          items: FRUITS,
          defaultOpen: true,
          onItemHighlighted: (_value: unknown, details: { index: number }) => {
            activeIndex.value = details.index
          },
        },
        () => [
          h(Combobox.Input),
          popup([
            h(Teleport, { to: 'body' }, h('button', { type: 'button' }, 'Portalled control')),
          ]),
        ],
      ),
    )
    await waitFor(() => expect(document.body.textContent).toContain('Portalled control'))
    const control = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Portalled control',
    )!
    control.focus()
    control.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()
    expect(activeIndex.value).toBe(null)
  })

  it('does not lock the page scroll for a closed multiple combobox that renders again', async () => {
    document.body.removeAttribute('style')
    document.documentElement.removeAttribute('style')
    const tick = ref(0)
    mount(() => {
      void tick.value
      return h(Combobox.Root, { multiple: true, value: [] }, () => [
        h(Combobox.Input),
        h(Combobox.Portal, null, () => h(Combobox.Positioner)),
      ])
    })
    tick.value += 1
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(document.body.style.overflowX).not.toBe('hidden')
    expect(document.body.style.overflowY).not.toBe('hidden')
    expect(document.documentElement.style.overflowX).not.toBe('hidden')
    expect(document.documentElement.style.overflowY).not.toBe('hidden')
  })

  it('selects several items and shows them as chips, removing one with its button', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Combobox.Root, { items: FRUITS, multiple: true, defaultValue: ['Apple', 'Banana'] }, () => [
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
      ]),
    )

    expect(screen.getByTestId('chip-Apple')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'remove Apple' }))
    await waitFor(() => expect(screen.queryByTestId('chip-Apple')).toBeNull())
    expect(screen.getByTestId('chip-Banana')).toBeInTheDocument()
  })

  it('moves the focus between the chips and the input with the arrow keys', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Combobox.Root, { items: FRUITS, multiple: true, defaultValue: ['Apple', 'Banana'] }, () => [
        h(Combobox.Chips, null, () => [
          h(Combobox.Chip, { 'data-testid': 'chip-Apple' }, () => 'Apple'),
          h(Combobox.Chip, { 'data-testid': 'chip-Banana' }, () => 'Banana'),
          h(Combobox.Input, { 'data-testid': 'input' }),
        ]),
        popup(),
      ]),
    )
    await user.click(screen.getByTestId('input'))
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('chip-Banana')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('chip-Apple')).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByTestId('input')).toHaveFocus()
  })

  it('renders the groups of grouped items and the items of each through a collection', async () => {
    const groups = [
      { value: 'Citrus', items: ['Orange', 'Lemon'] },
      { value: 'Berries', items: ['Strawberry'] },
    ]
    mount(() =>
      h(Combobox.Root, { items: groups, defaultOpen: true }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () =>
              h(Combobox.List, null, (group: { value: string; items: string[] }) =>
                h(Combobox.Group, { key: group.value, items: group.items }, () => [
                  h(Combobox.GroupLabel, null, () => group.value),
                  h(Combobox.Collection, null, (item: string) =>
                    h(Combobox.Item, { key: item, value: item }, () => item),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ]),
    )

    await waitFor(() => expect(screen.getAllByRole('group')).toHaveLength(2))
    const [citrus, berries] = screen.getAllByRole('group')
    expect(citrus).toHaveAttribute('aria-labelledby', screen.getByText('Citrus').id)
    expect(citrus.querySelectorAll('[role="option"]')).toHaveLength(2)
    expect(berries.querySelectorAll('[role="option"]')).toHaveLength(1)
  })

  it('registers the items of a virtualized list at their filtered indexes', async () => {
    const user = userEvent.setup()
    // A window of the filtered list, as a virtualizer renders it.
    const WindowedItems = defineComponent({
      setup: () => () =>
        Combobox.useFilteredItems<string>()
          .slice(1, 3)
          .map((item) => h(Combobox.Item, { key: item, value: item }, () => item)),
    })
    mount(() =>
      h(Combobox.Root, { virtualized: true, items: FRUITS }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () => h(Combobox.List, null, () => h(WindowedItems))),
          ),
        ),
      ]),
    )
    const input = screen.getByTestId('input')
    await user.click(input)
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2))

    // Apricot is the second item of the full list, so its index is 1 and not 0.
    expect(screen.getByRole('option', { name: 'Apricot' }).id).toMatch(/-1$/)
    await user.keyboard('{ArrowDown}{ArrowDown}')
    await waitFor(() =>
      expect(input.getAttribute('aria-activedescendant')).toBe(
        screen.getByRole('option', { name: 'Apricot' }).id,
      ),
    )
  })
})

describe('Combobox open performance', () => {
  // BN-270: opening changes the list's prop bag and the root's list navigation props a few times;
  // neither may render the items again (upstream's items keep their elements).
  it('renders each item once when the popup opens', async () => {
    const renders = new Map<string, number>()
    const item = (value: string) =>
      h(
        Combobox.Item,
        {
          key: value,
          value,
          render: (props: Record<string, unknown>) => {
            renders.set(value, (renders.get(value) ?? 0) + 1)
            return h('div', props)
          },
        },
        () => value,
      )
    mount(() =>
      h(Combobox.Root, { items: FRUITS }, () => [
        h(Combobox.Input, { 'data-testid': 'input' }),
        h(Combobox.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
        h(Combobox.Portal, null, () =>
          h(Combobox.Positioner, null, () =>
            h(Combobox.Popup, null, () =>
              h(Combobox.List, null, () => h(Combobox.Collection, null, { default: item })),
            ),
          ),
        ),
      ]),
    )

    expect(renders.size).toBe(0)
    screen.getByTestId('trigger').click()
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length))
    for (let i = 0; i < 5; i++) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }

    expect(Object.fromEntries(renders)).toEqual(
      Object.fromEntries(FRUITS.map((fruit) => [fruit, 1])),
    )
  })
})

describe('Combobox parity details', () => {
  // jsdom drops the whole style declaration of these spans (it cannot parse `clip-path`).
  it.skipIf(isJSDOM)(
    'keeps the hidden Dismiss buttons invisible and out of the layout',
    async () => {
      const user = userEvent.setup()
      mount(() =>
        h(Combobox.Root, { items: FRUITS }, () => [
          h(Combobox.Input, { 'data-testid': 'input' }),
          popup(),
        ]),
      )
      const input = screen.getByTestId('input')
      const before = input.getBoundingClientRect()

      await user.type(input, 'a')
      await waitFor(() => expect(screen.getAllByLabelText('Dismiss')).toHaveLength(2))
      for (const dismiss of screen.getAllByLabelText('Dismiss')) {
        const style = getComputedStyle(dismiss)
        expect(style.position).toBe('absolute')
        expect(style.overflow).toBe('hidden')
        expect(style.clipPath).toBe('inset(50%)')
        const box = dismiss.getBoundingClientRect()
        expect(box.width).toBeLessThanOrEqual(1)
        expect(box.height).toBeLessThanOrEqual(1)
      }
      const after = input.getBoundingClientRect()
      expect(after.top).toBe(before.top)
      expect(after.left).toBe(before.left)
    },
  )

  it('renders the outside focus guards before an element that follows the portal, as React does', async () => {
    const user = userEvent.setup()
    // The portal goes into the element the combobox is declared in, like the parity demo's.
    const host = document.createElement('div')
    document.body.append(host)
    const app = createApp({
      render: () =>
        h(Combobox.Root, { items: FRUITS }, () => [
          h(Combobox.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
          h(Combobox.Portal, { container: host }, () =>
            h(Combobox.Positioner, null, () =>
              h(Combobox.Popup, null, () => [
                h(Combobox.Input, { 'data-testid': 'input' }),
                h(Combobox.List, null, (item: string) =>
                  h(Combobox.Item, { key: item, value: item }, () => item),
                ),
              ]),
            ),
          ),
        ]),
    })
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })

    await user.click(screen.getByTestId('trigger'))
    await waitFor(() =>
      expect(host.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')).toHaveLength(
        2,
      ),
    )

    const [before, after] = host.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')
    const owner = host.querySelector('[aria-owns]')!
    // The Root renders its hidden input after its children, so after the portal's guards.
    const hiddenInput = host.querySelector('input[aria-hidden="true"]')!
    const portal = host.querySelector('[data-base-ui-portal]')!
    expect(before.nextElementSibling).toBe(owner)
    expect(owner.nextElementSibling).toBe(after)
    expect(after.nextElementSibling).toBe(hiddenInput)
    expect(hiddenInput.nextElementSibling).toBe(portal)
  })
})
