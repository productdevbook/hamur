import { createApp, defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import type { VNode } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import { Menu, useMenuRootContext } from '../src/menu'
import { Menubar } from '../src/menubar'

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
const press = async (element: Element) => {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await settle()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
  await settle()
}

const popup = (content: () => VNode[], popupProps: Record<string, unknown> = {}) =>
  h(Menu.Portal, null, () =>
    h(Menu.Positioner, { 'data-testid': 'positioner' }, () =>
      h(Menu.Popup, { 'data-testid': 'popup', ...popupProps }, content),
    ),
  )

const menu = (rootProps: Record<string, unknown>, content: () => VNode[]) =>
  h(Menu.Root, rootProps, () => [
    h(Menu.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    popup(content),
  ])

describe('Menu idioms', () => {
  it('follows v-model:open and emits openChange and openChangeComplete', async () => {
    const open = shallowRef(false)
    const onOpenChange = vi.fn()
    const onOpenChangeComplete = vi.fn()
    mount(() =>
      menu(
        {
          open: open.value,
          'onUpdate:open': (next: boolean) => {
            open.value = next
          },
          onOpenChange,
          onOpenChangeComplete,
        },
        () => [h(Menu.Item, { 'data-testid': 'a' }, () => 'A')],
      ),
    )
    await press(byId('trigger'))
    expect(open.value).toBe(true)
    expect(byId('popup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await key(byId('popup'), 'Escape')
    expect(open.value).toBe(false)
    expect(byId('popup')).toBe(null)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
  })

  it('gives an item slot its state members', async () => {
    const seen: { disabled?: boolean; highlighted?: boolean }[] = []
    mount(() =>
      menu({ defaultOpen: true }, () => [
        h(
          Menu.Item,
          { 'data-testid': 'a', disabled: true },
          (slot: { disabled: boolean; highlighted: boolean }) => {
            seen.push(slot)
            return `a ${slot.disabled}`
          },
        ),
      ]),
    )
    await settle()
    expect(byId('a').textContent).toBe('a true')
    expect(seen.at(-1)).toMatchObject({ disabled: true, highlighted: false })
  })

  it('reads the root through useMenuRootContext inside a part', async () => {
    let read: (() => unknown) | undefined
    const Probe = defineComponent({
      setup() {
        const { store } = useMenuRootContext()
        read = () => store.select('open')
        return () => h('span', 'probe')
      },
    })
    mount(() => menu({ defaultOpen: true }, () => [h(Probe)]))
    await settle()
    expect(read?.()).toBe(true)
    let error: unknown
    const outside = createApp({
      setup() {
        useMenuRootContext()
        return () => null
      },
    })
    outside.config.errorHandler = (caught) => {
      error = caught
    }
    outside.config.warnHandler = () => {}
    outside.mount(document.createElement('div'))
    expect((error as Error).message).toBe(
      'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.',
    )
  })

  it('exposes the element as $el of the trigger and the popup', async () => {
    const trigger = ref<any>(null)
    const popupRef = ref<any>(null)
    mount(() =>
      h(Menu.Root, { defaultOpen: true }, () => [
        h(Menu.Trigger, { ref: trigger, 'data-testid': 'trigger' }, () => 'Open'),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, { ref: popupRef, 'data-testid': 'popup' }, () => [
              h(Menu.Item, null, () => 'A'),
            ]),
          ),
        ),
      ]),
    )
    await settle()
    expect(trigger.value.$el).toBe(byId('trigger'))
    expect(popupRef.value.$el).toBe(byId('popup'))
  })

  it('toggles a checkbox item with defaultChecked and its change details', async () => {
    const onCheckedChange = vi.fn()
    mount(() =>
      menu({ defaultOpen: true }, () => [
        h(
          Menu.CheckboxItem,
          { 'data-testid': 'check', defaultChecked: true, onCheckedChange },
          () => [
            h(
              Menu.CheckboxItemIndicator,
              { 'data-testid': 'indicator' },
              (slot: { checked: boolean }) => `on ${slot.checked}`,
            ),
            'Show',
          ],
        ),
      ]),
    )
    await settle()
    expect(byId('check').getAttribute('aria-checked')).toBe('true')
    expect(byId('indicator').textContent).toBe('on true')
    await press(byId('check'))
    expect(onCheckedChange.mock.calls[0][0]).toBe(false)
    expect(onCheckedChange.mock.calls[0][1].reason).toBe('item-press')
    expect(byId('check').getAttribute('aria-checked')).toBe('false')
    expect(byId('indicator')).toBe(null)
  })

  it('updates v-model:checked, v-model:value and keeps the menu open for them', async () => {
    const checked = shallowRef(false)
    const value = shallowRef('a')
    mount(() =>
      menu({ defaultOpen: true }, () => [
        h(
          Menu.CheckboxItem,
          {
            'data-testid': 'check',
            checked: checked.value,
            'onUpdate:checked': (next: boolean) => {
              checked.value = next
            },
          },
          () => 'Show',
        ),
        h(
          Menu.RadioGroup,
          {
            value: value.value,
            'onUpdate:value': (next: string) => {
              value.value = next
            },
          },
          () => [
            h(Menu.RadioItem, { value: 'a', 'data-testid': 'a' }, () => 'A'),
            h(Menu.RadioItem, { value: 'b', 'data-testid': 'b' }, () => 'B'),
          ],
        ),
      ]),
    )
    await settle()
    await press(byId('check'))
    expect(checked.value).toBe(true)
    await press(byId('b'))
    expect(value.value).toBe('b')
    expect(byId('b').getAttribute('aria-checked')).toBe('true')
    expect(byId('popup')).not.toBe(null)
  })

  it('renders an item through a render function and closes on click', async () => {
    const onClick = vi.fn()
    mount(() =>
      menu({}, () => [
        h(Menu.Item, {
          'data-testid': 'a',
          onClick,
          render: (props: Record<string, unknown>) => h('li', props, 'rendered'),
        }),
      ]),
    )
    await press(byId('trigger'))
    expect(byId('a').tagName).toBe('LI')
    expect(byId('a').textContent).toBe('rendered')
    await press(byId('a'))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)
  })

  it('keeps the menu open with closeOnClick false', async () => {
    mount(() =>
      menu({ defaultOpen: true }, () => [
        h(Menu.Item, { 'data-testid': 'a', closeOnClick: false }, () => 'A'),
      ]),
    )
    await settle()
    await press(byId('a'))
    expect(byId('popup')).not.toBe(null)
  })

  it('emits openChange and update:open from a submenu root', async () => {
    const onOpenChange = vi.fn()
    const onUpdate = vi.fn()
    mount(() =>
      menu({ defaultOpen: true }, () => [
        h(Menu.SubmenuRoot, { onOpenChange, 'onUpdate:open': onUpdate }, () => [
          h(Menu.SubmenuTrigger, { 'data-testid': 'sub' }, () => 'More'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, { 'data-testid': 'subpopup' }, () => [
                h(Menu.Item, { 'data-testid': 'nested' }, () => 'Nested'),
              ]),
            ),
          ),
        ]),
      ]),
    )
    await settle()
    byId('sub').focus()
    await key(byId('sub'), 'ArrowRight')
    expect(byId('subpopup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onUpdate).toHaveBeenCalledWith(true)
  })

  it('filters with v-model:value on the provider', async () => {
    const value = shallowRef('')
    const onValueChange = vi.fn()
    mount(() =>
      h(
        Menu.FilterProvider,
        {
          value: value.value,
          onValueChange,
          'onUpdate:value': (next: string) => {
            value.value = next
          },
        },
        () =>
          menu({ defaultOpen: true }, () => [
            h(Menu.Input, { 'data-testid': 'input' }),
            h(Menu.Empty, { 'data-testid': 'empty' }, () => 'None'),
            h(Menu.List, null, () => [
              h(Menu.Item, { 'data-testid': 'apple' }, () => 'Apple'),
              h(Menu.Item, { 'data-testid': 'banana' }, () => 'Banana'),
            ]),
          ]),
      ),
    )
    await settle()
    const input = byId('input') as HTMLInputElement
    input.value = 'ban'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(value.value).toBe('ban')
    expect(onValueChange.mock.calls[0][0]).toBe('ban')
    expect(byId('apple')).toBe(null)
    expect(byId('banana')).not.toBe(null)
    input.value = 'zzz'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(byId('empty')).not.toBe(null)
  })

  it('opens from a detached trigger through a handle and passes the payload', async () => {
    const handle = Menu.createHandle<string>()
    mount(() =>
      h('div', [
        h(
          Menu.Trigger,
          { handle, id: 'detached', payload: 'hello', 'data-testid': 'trigger' },
          () => 'Open',
        ),
        h(Menu.Root, { handle }, ({ payload }: { payload?: string }) =>
          popup(() => [h(Menu.Item, { 'data-testid': 'item' }, () => `Item ${payload}`)]),
        ),
      ]),
    )
    await settle()
    await press(byId('trigger'))
    expect(byId('item').textContent).toBe('Item hello')
    expect(handle.isOpen).toBe(true)
    handle.close()
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('opens a context menu from a right click and follows v-model:open', async () => {
    const open = shallowRef(false)
    mount(() =>
      h(
        ContextMenu.Root,
        {
          open: open.value,
          'onUpdate:open': (next: boolean) => {
            open.value = next
          },
        },
        () => [
          h(ContextMenu.Trigger, { 'data-testid': 'area' }, () => 'Area'),
          h(ContextMenu.Portal, null, () =>
            h(ContextMenu.Positioner, null, () =>
              h(ContextMenu.Popup, { 'data-testid': 'popup' }, () => [
                h(ContextMenu.Item, { 'data-testid': 'copy' }, () => 'Copy'),
              ]),
            ),
          ),
        ],
      ),
    )
    byId('area').dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }),
    )
    await settle()
    expect(open.value).toBe(true)
    expect(byId('popup')).not.toBe(null)
    await key(byId('popup'), 'Escape')
    expect(open.value).toBe(false)
  })

  it('opens a menu of a menubar with the arrow keys across the bar', async () => {
    mount(() =>
      h(Menubar, { 'data-testid': 'bar' }, () => [
        h(Menu.Root, null, () => [
          h(Menu.Trigger, { 'data-testid': 'file' }, () => 'File'),
          popup(() => [h(Menu.Item, null, () => 'New')]),
        ]),
        h(Menu.Root, null, () => [
          h(Menu.Trigger, { 'data-testid': 'edit' }, () => 'Edit'),
          popup(() => [h(Menu.Item, null, () => 'Undo')], { 'data-testid': 'edit-popup' }),
        ]),
      ]),
    )
    await settle()
    expect(byId('file').getAttribute('role')).toBe('menuitem')
    byId('file').focus()
    await key(byId('file'), 'ArrowRight')
    await settle()
    expect(document.activeElement).toBe(byId('edit'))
  })
})
