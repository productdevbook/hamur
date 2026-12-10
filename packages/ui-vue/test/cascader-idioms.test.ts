import { createApp, createSSRApp, h, nextTick, ref, shallowRef } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Cascader } from '../src/cascader/index'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { render as renderWithUser, screen } from './upstream/helpers'

let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  resetLogOnce()
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const log of logs) log.mockRestore()
})
const logged = () => logs.flatMap((log) => log.mock.calls.map((call) => call.map(String).join(' ')))

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
  await nextTick()
}

const C = Cascader as any
const byId = (id: string) => screen.getByTestId(id)

interface Entry {
  value: string
  label: string
  children?: Entry[] | null
}
const APPLE: Entry = { value: 'apple', label: 'Apple' }
const PEAR: Entry = { value: 'pear', label: 'Pear' }
const LEEK: Entry = { value: 'leek', label: 'Leek' }
const FRUIT: Entry = { value: 'fruit', label: 'Fruit', children: [APPLE, PEAR] }
const VEG: Entry = { value: 'veg', label: 'Vegetable', children: [LEEK] }
const WATER: Entry = { value: 'water', label: 'Water' }
const ITEMS = [FRUIT, VEG, WATER]
const label = (item: Entry) => item.label

function columns(props: Record<string, unknown> = {}): VNode {
  return h(C.Columns, { 'data-testid': 'columns', 'aria-label': 'Food', ...props }, (column: any) =>
    h(
      C.Column,
      { key: column.level, column, 'data-testid': `column-${column.level}` },
      (item: Entry) =>
        h(C.Item, { key: item.value, value: item, 'data-testid': `item-${item.value}` }, () => [
          h(C.ItemText, { 'data-testid': `text-${item.value}` }),
          h(C.ItemIndicator, { 'data-testid': `indicator-${item.value}` }, () => 'x'),
          h(C.ItemIcon, { 'data-testid': `icon-${item.value}` }),
        ]),
    ),
  )
}

function cascader(
  rootProps: Record<string, unknown> = {},
  parts: {
    trigger?: Record<string, unknown>
    value?: Record<string, unknown>
    valueSlot?: unknown
    input?: boolean
    popup?: Record<string, unknown>
    clear?: boolean
    label?: boolean
    columns?: Record<string, unknown>
  } = {},
): VNode {
  return h(
    C.Root,
    {
      name: 'food',
      items: ITEMS,
      getItemChildren: (item: Entry) => item.children,
      itemToStringLabel: label,
      itemToStringValue: (item: Entry) => item.value,
      ...rootProps,
    },
    () => [
      parts.label ? h(C.Label, { 'data-testid': 'label' }, () => 'Food') : null,
      h(C.Trigger, { 'data-testid': 'trigger', ...parts.trigger }, () => [
        h(
          C.Value,
          { 'data-testid': 'value', placeholder: 'Pick food', ...parts.value },
          parts.valueSlot as never,
        ),
        h(C.Icon, { 'data-testid': 'icon' }),
      ]),
      parts.clear ? h(C.Clear, { 'data-testid': 'clear' }) : null,
      h(C.Portal, null, () =>
        h(C.Positioner, { 'data-testid': 'positioner' }, () =>
          h(C.Popup, { 'data-testid': 'popup', ...parts.popup }, () => [
            parts.input ? h(C.Input, { 'data-testid': 'input', 'aria-label': 'Search' }) : null,
            columns(parts.columns),
            h(C.Empty, { 'data-testid': 'empty' }, () => 'Nothing'),
            h(C.Status, { 'data-testid': 'status' }),
          ]),
        ),
      ),
    ],
  )
}

const itemOf = (value: string) => byId(`item-${value}`)

const serverRender = () =>
  h('div', [
    cascader({ defaultValue: APPLE, name: 'food' }),
    h(
      C.Root,
      {
        items: ITEMS,
        getItemChildren: (item: Entry) => item.children,
        itemToStringLabel: label,
        defaultValue: APPLE,
      },
      () => [columns({ 'data-testid': 'inline' })],
    ),
  ])

describe('Cascader: the idioms of the cascader before the primitive', () => {
  it('renders no element for the Root, a combobox Trigger, the Value and the hidden input', async () => {
    const { container } = await renderWithUser(() => cascader({ defaultValue: APPLE }))
    await settle()
    const trigger = byId('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger).toHaveAttribute('role', 'combobox')
    expect(trigger).toHaveAttribute('aria-haspopup', 'tree')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger.getAttribute('aria-labelledby')).toContain(byId('value').id)
    expect(container.firstElementChild).toBe(trigger)
    const hidden = container.querySelector<HTMLInputElement>('input[name="food"]')!
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden.value).toBe('apple')
    expect(byId('value').textContent).toBe('Fruit / Apple')
    expect(byId('icon')).toHaveAttribute('aria-hidden', 'true')
    expect(byId('icon').textContent).toBe('▼')
    expect(screen.queryByRole('tree')).toBeNull()
  })

  it('shows the placeholder, marks it, and shows the path of a value', async () => {
    const empty = await renderWithUser(() => cascader())
    await settle()
    expect(byId('value').textContent).toBe('Pick food')
    expect(byId('value')).toHaveAttribute('data-placeholder')
    empty.unmount()
    await renderWithUser(() => cascader({ defaultValue: APPLE }))
    await settle()
    expect(byId('value').textContent).toBe('Fruit / Apple')
    expect(byId('value')).not.toHaveAttribute('data-placeholder')
  })

  it('opens the columns with the trigger-press reason, names them, and closes with Escape', async () => {
    const onOpenChange = vi.fn()
    const { user } = await renderWithUser(() => cascader({ onOpenChange }))
    await user.click(byId('trigger'))
    await settle()
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    const tree = screen.getByRole('tree')
    expect(tree).toBe(byId('columns'))
    expect(tree).toHaveAttribute('aria-label', 'Food')
    expect(tree.id).not.toBe('')
    expect(byId('trigger')).toHaveAttribute('aria-expanded', 'true')
    expect(byId('trigger')).toHaveAttribute('aria-controls', tree.id)
    expect(byId('column-1')).toHaveAttribute('role', 'none')
    expect(byId('column-1')).toHaveAttribute('data-level', '1')
    const fruit = itemOf('fruit')
    expect(fruit).toHaveAttribute('role', 'treeitem')
    expect(fruit).toHaveAttribute('aria-level', '1')
    expect(fruit).toHaveAttribute('aria-posinset', '1')
    expect(fruit).toHaveAttribute('aria-setsize', '3')
    expect(fruit).toHaveAttribute('aria-expanded', 'true')
    expect(itemOf('water')).not.toHaveAttribute('aria-expanded')
    expect(fruit).toHaveAttribute('tabindex', '0')
    expect(itemOf('veg')).toHaveAttribute('tabindex', '-1')
    expect(byId('icon-fruit').textContent).toBe('›')
    expect(screen.queryByTestId('icon-water')).toBeNull()
    expect(byId('status')).toHaveAttribute('role', 'status')
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.queryByRole('tree')).toBeNull()
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
    expect(byId('trigger')).toHaveFocus()
  })

  it('opens at the first item with Down and at the last with Up, with the list-navigation reason', async () => {
    const onOpenChange = vi.fn()
    const first = await renderWithUser(() => cascader({ onOpenChange }))
    byId('trigger').focus()
    await first.user.keyboard('{ArrowDown}')
    await settle()
    expect(onOpenChange.mock.calls[0][1].reason).toBe('list-navigation')
    expect(itemOf('fruit')).toHaveFocus()
    first.unmount()
    await settle()
    const last = await renderWithUser(() => cascader())
    byId('trigger').focus()
    await last.user.keyboard('{ArrowUp}')
    await settle()
    expect(itemOf('water')).toHaveFocus()
  })

  it('supports v-model:open, with openChange before update:open, and openChangeComplete', async () => {
    const order: string[] = []
    const model = ref(false)
    const onOpenChangeComplete = vi.fn()
    const { user } = await renderWithUser(() =>
      cascader({
        open: model.value,
        onOpenChange: () => order.push('openChange'),
        'onUpdate:open': (next: boolean) => {
          order.push('update:open')
          model.value = next
        },
        onOpenChangeComplete,
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    expect(order).toEqual(['openChange', 'update:open'])
    expect(screen.getByRole('tree')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await settle()
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('opens the next column on a parent press and chooses a leaf with the details, closing', async () => {
    const order: string[] = []
    const value = shallowRef<unknown>(null)
    let details: any
    const { user } = await renderWithUser(() =>
      cascader({
        value: value.value,
        onValueChange: (_next: unknown, eventDetails: any) => {
          order.push('valueChange')
          details = eventDetails
        },
        'onUpdate:value': (next: unknown) => {
          order.push('update:value')
          value.value = next
        },
      }),
    )
    await user.click(byId('trigger'))
    await settle()
    await user.click(itemOf('veg'))
    await settle()
    expect(byId('column-2')).toHaveAttribute('role', 'group')
    expect(byId('column-2')).toHaveAttribute('data-level', '2')
    expect(itemOf('veg')).toHaveAttribute('aria-owns', byId('column-2').id)
    expect(itemOf('leek')).toHaveAttribute('aria-level', '2')
    expect(order).toEqual([])
    await user.click(itemOf('leek'))
    await settle()
    expect(order).toEqual(['valueChange', 'update:value'])
    expect(value.value).toBe(LEEK)
    expect(details.reason).toBe('item-press')
    expect(details.item).toBe(LEEK)
    expect(screen.queryByRole('tree')).toBeNull()
    expect(byId('value').textContent).toBe('Vegetable / Leek')
  })

  it('keeps a controlled value when the change is canceled', async () => {
    const { user } = await renderWithUser(() =>
      cascader({ value: null, onValueChange: (_value: unknown, details: any) => details.cancel() }),
    )
    await user.click(byId('trigger'))
    await settle()
    await user.click(itemOf('water'))
    await settle()
    expect(byId('value').textContent).toBe('Pick food')
  })

  it('moves through the columns with the arrow keys and chooses with Enter', async () => {
    const onValueChange = vi.fn()
    const { user } = await renderWithUser(() => cascader({ onValueChange, defaultOpen: true }))
    await settle()
    itemOf('fruit').focus()
    await user.keyboard('{ArrowRight}')
    await settle()
    expect(itemOf('apple')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(itemOf('pear')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    await settle()
    expect(itemOf('fruit')).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowDown}{Enter}')
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual(PEAR)
  })

  it('calls the Columns, Column and Item slots, the Value slot, and the Item state slot', async () => {
    const seen: any = { column: [], item: [], value: [], state: [] }
    await renderWithUser(() =>
      h(
        C.Root,
        {
          items: ITEMS,
          getItemChildren: (item: Entry) => item.children,
          itemToStringLabel: label,
          defaultValue: APPLE,
        },
        () => [
          h(C.Trigger, null, () =>
            h(C.Value, null, (value: unknown, paths: unknown[][]) => {
              seen.value.push([value, paths])
              return 'chosen'
            }),
          ),
          h(C.Portal, null, () =>
            h(C.Positioner, null, () =>
              h(C.Popup, null, () =>
                h(C.Columns, { 'aria-label': 'Food' }, (column: any) => {
                  seen.column.push(column)
                  return h(
                    C.Column,
                    { key: column.level, column },
                    (item: Entry, index: number) => {
                      seen.item.push([item.value, index])
                      return h(
                        C.Item,
                        { key: item.value, value: item, 'data-testid': `item-${item.value}` },
                        (state: any) => {
                          seen.state.push([item.value, state.selected, state.expanded, state.level])
                          return item.label
                        },
                      )
                    },
                  )
                }),
              ),
            ),
          ),
        ],
      ),
    )
    await settle()
    const trigger = document.querySelector('button')!
    trigger.click()
    await settle()
    expect(seen.value.at(-1)).toEqual([APPLE, [[FRUIT, APPLE]]])
    expect(seen.column.map((column: any) => column.level)).toEqual(expect.arrayContaining([1, 2]))
    expect(seen.column[0].items).toEqual(ITEMS)
    expect(seen.item).toEqual(
      expect.arrayContaining([
        ['fruit', 0],
        ['apple', 0],
        ['pear', 1],
      ]),
    )
    expect(seen.state).toEqual(expect.arrayContaining([['apple', true, false, 2]]))
    expect(byId('item-apple')).toHaveAttribute('data-selected')
    expect(byId('item-apple')).toHaveAttribute('aria-selected', 'true')
  })

  it('searches with the Input into a results column, and Escape clears the text', async () => {
    const order: string[] = []
    const text = ref('')
    let reason = ''
    const { user } = await renderWithUser(() =>
      cascader(
        {
          inputValue: text.value,
          onInputValueChange: (_value: string, details: any) => {
            order.push('inputValueChange')
            reason = details.reason
          },
          'onUpdate:inputValue': (value: string) => {
            order.push('update:inputValue')
            text.value = value
          },
        },
        { input: true },
      ),
    )
    await user.click(byId('trigger'))
    await settle()
    const input = byId('input')
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('aria-autocomplete', 'list')
    expect(input).toHaveAttribute('aria-controls', byId('columns').id)
    await user.type(input, 'app')
    await settle()
    expect(order.slice(0, 2)).toEqual(['inputValueChange', 'update:inputValue'])
    expect(reason).toBe('input-change')
    expect(byId('columns')).toHaveAttribute('data-filtering')
    expect(byId('column-1')).toHaveAttribute('data-results')
    expect(byId('text-apple').textContent).toBe('Fruit / Apple')
    await user.keyboard('{Escape}')
    await settle()
    expect(text.value).toBe('')
    expect(reason).toBe('input-clear')
    expect(screen.getByRole('tree')).toBeInTheDocument()
  })

  it('shows Empty while the search has no results', async () => {
    const { user } = await renderWithUser(() => cascader({}, { input: true }))
    await user.click(byId('trigger'))
    await settle()
    await user.type(byId('input'), 'zzz')
    await settle()
    expect(byId('empty')).toBeInTheDocument()
    expect(byId('columns')).toHaveAttribute('data-empty')
  })

  it('empties the value with Clear, which renders only while there is a value', async () => {
    const onValueChange = vi.fn()
    const { user } = await renderWithUser(() =>
      cascader({ defaultValue: APPLE, onValueChange }, { clear: true }),
    )
    await settle()
    expect(byId('clear')).toHaveAttribute('aria-label', 'Clear')
    await user.click(byId('clear'))
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBeNull()
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(screen.queryByTestId('clear')).toBeNull()
    expect(byId('value').textContent).toBe('Pick food')
  })

  it('checks and half-checks items with multiple and cascade, and stays open', async () => {
    const { user } = await renderWithUser(() =>
      cascader({ multiple: true, cascade: true, defaultOpen: true }),
    )
    await settle()
    await user.click(itemOf('fruit'))
    await settle()
    await user.click(itemOf('apple'))
    await settle()
    expect(screen.getByRole('tree')).toBeInTheDocument()
    expect(itemOf('apple')).toHaveAttribute('aria-checked', 'true')
    expect(itemOf('apple')).toHaveAttribute('data-checked')
    expect(itemOf('fruit')).toHaveAttribute('aria-checked', 'mixed')
    expect(itemOf('fruit')).toHaveAttribute('data-indeterminate')
    expect(screen.getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true')
  })

  it('opens but cannot change the value while read-only, and does not open while disabled', async () => {
    const onValueChange = vi.fn()
    const readOnly = await renderWithUser(() =>
      cascader({ readOnly: true, onValueChange }, { clear: true }),
    )
    await readOnly.user.click(byId('trigger'))
    await settle()
    expect(byId('trigger')).toHaveAttribute('aria-readonly', 'true')
    expect(screen.getByRole('tree')).toBeInTheDocument()
    await readOnly.user.click(itemOf('water'))
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    readOnly.unmount()
    await settle()
    const onOpenChange = vi.fn()
    const disabled = await renderWithUser(() => cascader({ disabled: true, onOpenChange }))
    await disabled.user.click(byId('trigger'))
    await settle()
    expect(byId('trigger')).toBeDisabled()
    expect(screen.queryByRole('tree')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('is named by its Label, which focuses the Trigger, and by a Field label', async () => {
    const { user } = await renderWithUser(() => cascader({}, { label: true }))
    await settle()
    expect(byId('trigger').getAttribute('aria-labelledby')).toContain(byId('label').id)
    await user.click(byId('label'))
    expect(byId('trigger')).toHaveFocus()
  })

  it('takes the Field name, fills, dirties and touches its Field', async () => {
    const { user, container } = await renderWithUser(() =>
      h(Field.Root, { name: 'fieldName' }, () => [
        h(Field.Label, { 'data-testid': 'field-label' }, () => 'Food'),
        cascader({ name: undefined }),
        h('button', { 'data-testid': 'outside' }, 'outside'),
      ]),
    )
    await settle()
    const trigger = byId('trigger')
    expect(trigger.getAttribute('aria-labelledby')).toContain(byId('field-label').id)
    expect(container.querySelector('input[name="fieldName"]')).toBeTruthy()
    expect(trigger).not.toHaveAttribute('data-filled')
    await user.click(trigger)
    await settle()
    await user.click(itemOf('water'))
    await settle()
    expect(trigger).toHaveAttribute('data-filled')
    expect(trigger).toHaveAttribute('data-dirty')
    byId('outside').focus()
    await settle()
    expect(trigger).toHaveAttribute('data-touched')
  })

  it('renders the columns inline, without a Popup, as the control itself', async () => {
    const { container } = await renderWithUser(() =>
      h(
        C.Root,
        { items: ITEMS, getItemChildren: (item: Entry) => item.children, itemToStringLabel: label },
        () => [columns()],
      ),
    )
    await settle()
    expect(screen.getByRole('tree')).toBe(byId('columns'))
    expect(container.querySelector('[role="status"]')).toBeTruthy()
    expect(itemOf('fruit')).toBeInTheDocument()
  })

  it('takes class, style, render and a ref on the parts, and exposes their elements as $el', async () => {
    const trigger = ref<any>(null)
    const popup = ref<any>(null)
    const { user } = await renderWithUser(() =>
      cascader(
        {},
        {
          trigger: {
            class: 'trigger-class',
            style: { color: 'red' },
            ref: (value: any) => (trigger.value = value),
          },
          value: { render: h('em') },
          popup: { ref: (value: any) => (popup.value = value), class: 'popup-class' },
        },
      ),
    )
    await settle()
    expect(byId('trigger')).toHaveClass('trigger-class')
    expect(byId('trigger').style.color).toBe('red')
    expect(trigger.value.$el).toBe(byId('trigger'))
    expect(byId('value').tagName).toBe('EM')
    await user.click(byId('trigger'))
    await settle()
    expect(byId('popup')).toHaveClass('popup-class')
    expect(popup.value.$el).toBe(byId('popup'))
  })

  it('warns for a part outside a Root and renders nothing', async () => {
    const container = document.createElement('div')
    const app = createApp({ render: () => h(C.Trigger, { 'data-testid': 'trigger' }) })
    app.mount(container)
    expect(container.querySelector('[data-testid="trigger"]')).toBeNull()
    expect(logged().join(' ')).toMatch(/Cascader/)
    app.unmount()
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="combobox"')
    expect(html).toContain('name="food"')
    expect(html).toContain('role="tree"')
    expect(html).toContain('aria-owns')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    await settle()
    expect(container.querySelector('[role="combobox"]')).toBeTruthy()
    expect(logged()).toEqual([])
    app.unmount()
    container.remove()
  })
})
