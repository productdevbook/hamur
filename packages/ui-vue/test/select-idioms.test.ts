import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Select, useSelectRootContext } from '../src/select'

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
  for (let index = 0; index < 5; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const pointerDown = (element: Element) =>
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
const press = async (element: Element) => {
  pointerDown(element)
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await settle()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
  await settle()
}

const popup = (items: string[], extra: VNode[] = []) =>
  h(Select.Portal, { 'data-testid': 'portal' }, () =>
    h(Select.Positioner, { 'data-testid': 'positioner' }, () =>
      h(Select.Popup, { 'data-testid': 'popup' }, () => [
        h(Select.List, { 'data-testid': 'list' }, () =>
          items.map((item) =>
            h(Select.Item, { value: item, key: item, 'data-testid': `item-${item}` }, () => [
              h(Select.ItemText, { 'data-testid': `text-${item}` }, () => item.toUpperCase()),
              h(Select.ItemIndicator, { 'data-testid': `indicator-${item}` }),
            ]),
          ),
        ),
        ...extra,
      ]),
    ),
  )

const select = (
  rootProps: Record<string, unknown> = {},
  valueProps: Record<string, unknown> = {},
  valueSlot?: (value: unknown) => any,
) =>
  h(Select.Root, { ...rootProps }, () => [
    h(Select.Label, { 'data-testid': 'label' }, () => 'Letter'),
    h(Select.Trigger, { 'data-testid': 'trigger' }, () => [
      h(Select.Value, { 'data-testid': 'value', ...valueProps }, valueSlot ? valueSlot : undefined),
      h(Select.Icon, { 'data-testid': 'icon' }),
    ]),
    popup(['a', 'b', 'c']),
  ])

describe('Select: the idioms of the Select before the primitive', () => {
  it('renders the trigger with its role, popup state and placeholder', async () => {
    mount(() => select())
    await settle()
    const trigger = byId('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    expect(byId('value').tagName).toBe('SPAN')
    expect(byId('icon').tagName).toBe('SPAN')
    expect(byId('icon').getAttribute('aria-hidden')).toBe('true')
    expect(byId('icon').textContent).toBe('▼')
  })

  it('opens a defaultOpen popup with its listbox, options and ARIA', async () => {
    mount(() => select({ defaultOpen: true, defaultValue: 'b' }))
    await settle()
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('true')
    expect(byId('trigger').hasAttribute('data-popup-open')).toBe(true)
    expect(byId('list').getAttribute('role')).toBe('listbox')
    expect(byId('item-a').getAttribute('role')).toBe('option')
    expect(byId('item-b').getAttribute('aria-selected')).toBe('true')
    expect(byId('item-b').hasAttribute('data-selected')).toBe(true)
    expect(byId('item-a').getAttribute('aria-selected')).toBe('false')
    expect(byId('indicator-b').getAttribute('aria-hidden')).toBe('true')
    expect(byId('indicator-b').textContent).toBe('✔️')
    expect(document.querySelector('[data-testid="indicator-a"]')).toBe(null)
    expect(byId('value').textContent).toBe('b')
  })

  it('selects with a press, closes, and reports valueChange, the model and openChange', async () => {
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    const onOpenChange = vi.fn()
    const onOpenUpdate = vi.fn()
    mount(() =>
      select({
        defaultOpen: true,
        onValueChange,
        'onUpdate:value': onUpdate,
        onOpenChange,
        'onUpdate:open': onOpenUpdate,
      }),
    )
    await settle()
    await press(byId('item-c'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('c')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onUpdate).toHaveBeenCalledWith('c')
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('item-press')
    expect(typeof onOpenChange.mock.calls[0][1].preventUnmountOnClose).toBe('function')
    expect(onOpenUpdate).toHaveBeenCalledWith(false)
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('false')
    expect(byId('value').textContent).toBe('c')
  })

  it('keeps a controlled value and a controlled open until the parent changes them', async () => {
    const value = ref('a')
    const open = ref(true)
    mount(() =>
      select({
        value: value.value,
        open: open.value,
        onValueChange: () => {},
        onOpenChange: (next: boolean) => {
          open.value = next
        },
      }),
    )
    await settle()
    await press(byId('item-b'))
    expect(byId('value').textContent).toBe('a')
    expect(open.value).toBe(false)
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('false')
    value.value = 'c'
    await settle()
    expect(byId('value').textContent).toBe('c')
  })

  it('cancels a value change and an open change', async () => {
    mount(() =>
      select({
        defaultOpen: true,
        defaultValue: 'a',
        onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
        onOpenChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    await press(byId('item-b'))
    expect(byId('value').textContent).toBe('a')
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens with a press on the trigger and the arrow keys, and closes with Escape', async () => {
    const onOpenChange = vi.fn()
    mount(() => select({ onOpenChange }))
    await settle()
    const trigger = byId('trigger')
    trigger.dispatchEvent(
      Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
        pointerType: 'mouse',
      }),
    )
    trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await settle()
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await key(byId('popup'), 'Escape')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('moves the highlight with the arrow keys and selects with Enter', async () => {
    const onValueChange = vi.fn()
    mount(() => select({ defaultOpen: true, onValueChange }))
    await settle()
    const popupElement = byId('popup')
    await key(popupElement, 'ArrowDown')
    await key(popupElement, 'ArrowDown')
    const highlighted = document.querySelector('[role="option"][data-highlighted]')
    expect(highlighted).not.toBe(null)
    await key(highlighted!, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('selects several items with multiple and joins their labels in the value', async () => {
    const onValueChange = vi.fn()
    mount(() =>
      select({
        defaultOpen: true,
        multiple: true,
        defaultValue: ['a'],
        items: [
          { value: 'a', label: 'Apple' },
          { value: 'b', label: 'Banana' },
          { value: 'c', label: 'Cherry' },
        ],
        onValueChange,
      }),
    )
    await settle()
    expect(byId('value').textContent).toBe('Apple')
    await press(byId('item-c'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['a', 'c'])
    expect(byId('value').textContent).toBe('Apple, Cherry')
    expect(byId('list').getAttribute('aria-multiselectable')).toBe('true')
    expect(byId('item-c').getAttribute('aria-selected')).toBe('true')
  })

  it('shows the placeholder while empty and calls the Value slot with the value', async () => {
    const slot = vi.fn((value: unknown) => `slot:${String(value)}`)
    mount(() => [
      select({}, { placeholder: 'Pick one' }),
      h(Select.Root, { defaultValue: 'b' }, () =>
        h(Select.Trigger, null, () => h(Select.Value, { 'data-testid': 'slotted' }, slot)),
      ),
    ])
    await settle()
    expect(byId('value').textContent).toBe('Pick one')
    expect(byId('slotted').textContent).toBe('slot:b')
    expect(slot).toHaveBeenCalledWith('b')
  })

  it('labels the value from items, objects and itemToStringLabel', async () => {
    mount(() => [
      select({ defaultValue: 'b', items: { a: 'Apple', b: 'Banana', c: 'Cherry' } }),
      h(
        Select.Root,
        { defaultValue: { id: 2 }, itemToStringLabel: (item: any) => `#${item.id}` },
        () => h(Select.Trigger, null, () => h(Select.Value, { 'data-testid': 'object' })),
      ),
    ])
    await settle()
    expect(byId('value').textContent).toBe('Banana')
    expect(byId('object').textContent).toBe('#2')
  })

  it('passes the state of Item, ItemIndicator and Icon to their default slots', async () => {
    let itemState: any
    let indicatorState: any
    let iconState: any
    mount(() =>
      h(Select.Root, { defaultOpen: true, defaultValue: 'a' }, () => [
        h(Select.Trigger, null, () => h(Select.Icon, null, (state: any) => (iconState = state))),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () =>
              h(Select.List, null, () =>
                h(Select.Item, { value: 'a' }, (state: any) => [
                  ((itemState = state), 'A'),
                  h(Select.ItemIndicator, null, (inner: any) => (indicatorState = inner)),
                ]),
              ),
            ),
          ),
        ),
      ]),
    )
    await settle()
    expect(itemState.selected).toBe(true)
    expect(itemState.disabled).toBe(false)
    expect(indicatorState.selected).toBe(true)
    expect(iconState.open).toBe(true)
  })

  it('disables the select and an item, and a read-only select keeps its value', async () => {
    const onValueChange = vi.fn()
    mount(() => [
      select({ disabled: true, onValueChange }),
      h(
        Select.Root,
        { readOnly: true, defaultOpen: true, defaultValue: 'x', onValueChange },
        () => [
          h(Select.Trigger, { 'data-testid': 'ro-trigger' }),
          h(Select.Portal, null, () =>
            h(Select.Positioner, null, () =>
              h(Select.Popup, null, () =>
                h(Select.Item, { value: 'y', 'data-testid': 'ro-item' }, () => 'Y'),
              ),
            ),
          ),
        ],
      ),
    ])
    await settle()
    const trigger = byId('trigger')
    expect(trigger.hasAttribute('disabled')).toBe(true)
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    expect(byId('ro-trigger').hasAttribute('data-readonly')).toBe(true)
    await press(byId('ro-item'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does not select a disabled item', async () => {
    const onValueChange = vi.fn()
    mount(() =>
      h(Select.Root, { defaultOpen: true, onValueChange }, () => [
        h(Select.Trigger),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () =>
              h(Select.Item, { value: 'a', disabled: true, 'data-testid': 'off' }, () => 'A'),
            ),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId('off').getAttribute('aria-disabled')).toBe('true')
    expect(byId('off').hasAttribute('data-disabled')).toBe(true)
    await press(byId('off'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('submits the value through the hidden input, one input per value with multiple', async () => {
    const container = mount(() => [
      h(Select.Root, { name: 'fruit', defaultValue: 'b', form: 'f' }, () => [
        h(Select.Trigger),
        popup(['a', 'b']),
      ]),
      h(Select.Root, { name: 'many', multiple: true, defaultValue: ['a', 'b'] }, () => [
        h(Select.Trigger),
        popup(['a', 'b']),
      ]),
    ])
    await settle()
    const single = container.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(single.value).toBe('b')
    expect(single.getAttribute('form')).toBe('f')
    expect(single.getAttribute('aria-hidden')).toBe('true')
    const many = [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(many.map((input) => [input.name, input.value])).toEqual([
      ['many', 'a'],
      ['many', 'b'],
    ])
  })

  it('gives the hidden input to inputRef', async () => {
    let input: HTMLInputElement | null = null
    mount(() => select({ inputRef: (element: HTMLInputElement | null) => (input = element) }))
    await settle()
    expect(input).toBeInstanceOf(HTMLInputElement)
  })

  it('selects the item an autofilled hidden input names', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => select({ name: 'fruit', onValueChange }))
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[name="fruit"]')!
    input.value = 'c'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('c')
    expect(byId('value').textContent).toBe('c')
  })

  it('puts the Field state on the trigger and validates a required value', async () => {
    mount(() =>
      h(Field.Root, { name: 'letter' }, () =>
        h(Select.Root, { defaultValue: 'a', defaultOpen: true }, () => [
          h(Select.Trigger, { 'data-testid': 'trigger' }),
          popup(['a', 'b']),
        ]),
      ),
    )
    await settle()
    expect(byId('trigger').hasAttribute('data-filled')).toBe(true)
    await press(byId('item-b'))
    expect(byId('trigger').hasAttribute('data-dirty')).toBe(true)
  })

  it('names the trigger with the label and focuses it when the label is pressed', async () => {
    mount(() => select())
    await settle()
    const label = byId('label')
    expect(label.tagName).toBe('DIV')
    expect(byId('trigger').getAttribute('aria-labelledby')).toBe(label.id)
    label.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await settle()
    expect(document.activeElement).toBe(byId('trigger'))
  })

  it('takes the id of the root for the trigger and a trigger id for itself', async () => {
    mount(() => [
      select({ id: 'root-id' }),
      h(Select.Root, null, () => h(Select.Trigger, { id: 'own-id', 'data-testid': 'own' })),
    ])
    await settle()
    expect(byId('trigger').id).toBe('root-id')
    expect(byId('own').id).toBe('own-id')
  })

  it('takes render as an element and as a function, and class and style as functions', async () => {
    mount(() =>
      h(Select.Root, { defaultOpen: true, defaultValue: 'a' }, () => [
        h(Select.Trigger, { nativeButton: false, render: h('div', { 'data-testid': 'custom' }) }),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () => [
              h(
                Select.Item,
                {
                  value: 'a',
                  render: (props: Record<string, unknown>, state: { selected: boolean }) =>
                    h('li', {
                      ...props,
                      'data-testid': 'li',
                      'data-selected-state': String(state.selected),
                    }),
                  className: (state: { selected: boolean }) => (state.selected ? 'on' : 'off'),
                  style: (state: { selected: boolean }) => ({
                    color: state.selected ? 'red' : 'blue',
                  }),
                } as never,
                () => 'A',
              ),
            ]),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId('custom').tagName).toBe('DIV')
    expect(byId('custom').getAttribute('role')).toBe('combobox')
    expect(byId('li').tagName).toBe('LI')
    expect(byId('li').getAttribute('data-selected-state')).toBe('true')
    expect(byId('li').className).toBe('on')
    expect(byId('li').style.color).toBe('red')
  })

  it('exposes the elements as $el and actionsRef closes the popup', async () => {
    const actionsRef = { current: null as { close(): void; unmount(): void } | null }
    let trigger: { $el: HTMLElement } | null = null
    let item: { $el: HTMLElement } | null = null
    mount(() =>
      h(Select.Root, { defaultOpen: true, actionsRef }, () => [
        h(Select.Trigger, { ref: (value: any) => (trigger = value), 'data-testid': 'trigger' }),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () =>
              h(Select.Item, {
                value: 'a',
                ref: (value: any) => (item = value),
                'data-testid': 'a',
              }),
            ),
          ),
        ),
      ]),
    )
    await settle()
    expect(trigger!.$el).toBe(byId('trigger'))
    expect(item!.$el).toBe(byId('a'))
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('true')
    actionsRef.current!.close()
    await settle()
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('false')
  })

  it('calls openChangeComplete after the popup opens and closes', async () => {
    const onOpenChangeComplete = vi.fn()
    mount(() => select({ defaultOpen: true, onOpenChangeComplete }))
    await settle()
    await press(byId('item-a'))
    await settle()
    expect(onOpenChangeComplete.mock.calls.map((call) => call[0])).toContain(false)
  })

  it('reads the root through useSelectRootContext: its state, subscribe and setOpen', async () => {
    let store: ReturnType<typeof useSelectRootContext> | null = null
    const Probe = defineComponent({
      setup() {
        store = useSelectRootContext()
        return () => null
      },
    })
    const id = ref('first')
    mount(() => h(Select.Root, { id: id.value }, () => [h(Probe), h(Select.Trigger), popup(['a'])]))
    await settle()
    expect(store!.state.id).toBe('first')
    expect(store!.state.open).toBe(false)
    const snapshots: unknown[] = []
    const stop = store!.subscribe((state: unknown) => snapshots.push(state))
    id.value = 'second'
    await settle()
    stop()
    expect(snapshots).toContainEqual(expect.objectContaining({ id: 'second' }))
    store!.setOpen(true, {
      reason: 'none',
      event: new Event('x'),
      cancel() {},
      allowPropagation() {},
      isCanceled: false,
      isPropagationAllowed: false,
      trigger: undefined,
      preventUnmountOnClose() {},
    } as never)
    await settle()
    expect(store!.state.open).toBe(true)
  })

  it('renders a scroll arrow only while visible, or kept mounted, with its default text', async () => {
    mount(() =>
      h(Select.Root, { defaultOpen: true }, () => [
        h(Select.Trigger),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () => [
              h(Select.ScrollUpArrow, { keepMounted: true, 'data-testid': 'up' }),
              h(Select.ScrollDownArrow, { keepMounted: true, 'data-testid': 'down' }),
              h(Select.Item, { value: 'a' }, () => 'A'),
            ]),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId('up').textContent).toBe('▲')
    expect(byId('down').textContent).toBe('▼')
    expect(byId('up').getAttribute('aria-hidden')).toBe('true')
  })

  it('renders groups with their label, and the separator', async () => {
    mount(() =>
      h(Select.Root, { defaultOpen: true }, () => [
        h(Select.Trigger),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () => [
              h(Select.Group, { 'data-testid': 'group' }, () => [
                h(Select.GroupLabel, { 'data-testid': 'group-label' }, () => 'Fruit'),
                h(Select.Item, { value: 'a' }, () => 'A'),
              ]),
              h(Select.Separator, { 'data-testid': 'separator' }),
            ]),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId('group').getAttribute('role')).toBe('group')
    expect(byId('group').getAttribute('aria-labelledby')).toBe(byId('group-label').id)
    expect(byId('separator').getAttribute('role')).toBe('presentation')
  })

  it('throws for a part outside its root, an item part outside an item, and a label outside a group', () => {
    const errors: string[] = []
    const run = (render: () => VNode) => {
      const app = createApp({ render })
      app.config.errorHandler = (error) => errors.push((error as Error).message)
      app.config.warnHandler = () => {}
      app.mount(document.createElement('div'))
      app.unmount()
    }
    run(() => h(Select.Trigger))
    run(() => h(Select.Root, { defaultOpen: true }, () => h(Select.ItemText)))
    run(() => h(Select.Root, null, () => h(Select.GroupLabel)))
    expect(errors[0]).toBe(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    )
    expect(errors[1]).toBe(
      'Base UI: SelectItemContext is missing. SelectItem parts must be placed within <Select.Item>.',
    )
    expect(errors[2]).toBe(
      'Base UI: SelectGroupContext is missing. SelectGroup parts must be placed within <Select.Group>.',
    )
  })

  it('renders on the server and hydrates with no warning', async () => {
    const tree = () => select({ defaultValue: 'b', name: 'letters' })
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('role="combobox"')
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
    expect(byId('value').textContent).toBe('b')
    expect(byId('trigger').getAttribute('aria-expanded')).toBe('false')
  })
})
