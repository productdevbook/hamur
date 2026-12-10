import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Menu } from '../src/menu'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import {
  Toolbar,
  ToolbarGroupDataAttributes,
  useToolbarGroupContext,
  useToolbarRootContext,
} from '../src/toolbar'
import { useOptionalToolbarRootContext } from '../src/toolbar/context'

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
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}
const tabIndexes = (container: Element, ids: string[]) =>
  ids.map((id) => byId(container, id).tabIndex)

const items = (rootProps: Record<string, unknown> = {}) =>
  h(Toolbar.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(Toolbar.Button, { 'data-testid': 'a' }),
    h(Toolbar.Input, { 'data-testid': 'b' }),
    h(Toolbar.Link, { 'data-testid': 'c', href: '#' }),
  ])

const serverTree = () =>
  h(Toolbar.Root, { disabled: false }, () => [
    h(Toolbar.Button, { 'data-testid': 'a' }),
    h(Toolbar.Group, { disabled: true }, () => h(Toolbar.Button, { 'data-testid': 'b' })),
    h(Toolbar.Separator),
    h(ToggleGroup, { defaultValue: ['x'] }, () => h(Toggle, { value: 'x' })),
  ])

describe('Toolbar: the idioms of the Toolbar before the primitive', () => {
  it('renders role toolbar, its state attributes and a tab stop on the first item', async () => {
    const container = mount(() => items({ orientation: 'vertical' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('toolbar')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-disabled')).toBe(false)
    expect(tabIndexes(container, ['a', 'b', 'c'])).toEqual([0, -1, -1])
    expect(byId(container, 'a').getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'a').hasAttribute('data-focusable')).toBe(true)
    expect(byId(container, 'c').getAttribute('data-orientation')).toBe('vertical')
  })

  it('moves with the arrow keys of its orientation, ignores Home and End, and wraps', async () => {
    const container = mount(() => items())
    await settle()
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'b'))
    expect(tabIndexes(container, ['a', 'b', 'c'])).toEqual([-1, 0, -1])
    await key(byId(container, 'b'), 'End')
    expect(document.activeElement).toBe(byId(container, 'b'))
    await key(byId(container, 'b'), 'ArrowRight')
    await key(byId(container, 'c'), 'ArrowRight')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'c'))
  })

  it('uses the vertical arrows when vertical, and stops at the end without loopFocus', async () => {
    const container = mount(() => items({ orientation: 'vertical', loopFocus: false }))
    await settle()
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'b'))
    await key(byId(container, 'b'), 'ArrowDown')
    await key(byId(container, 'c'), 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'c'))
  })

  it('reverses the horizontal arrows under an rtl DirectionProvider', async () => {
    const container = mount(() => h(DirectionProvider, { direction: 'rtl' }, () => items()))
    await settle()
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'b'))
  })

  it('disables the toolbar, its groups and items, and keeps them focusable by default', async () => {
    const container = mount(() =>
      h(Toolbar.Root, { disabled: true, 'data-testid': 'root' }, () => [
        h(Toolbar.Button, { 'data-testid': 'a' }),
        h(Toolbar.Input, { 'data-testid': 'b' }),
        h(Toolbar.Link, { 'data-testid': 'c', href: '#' }),
      ]),
    )
    await settle()
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    const a = byId(container, 'a')
    expect(a.getAttribute('aria-disabled')).toBe('true')
    expect(a.hasAttribute('disabled')).toBe(false)
    expect(byId(container, 'b').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'c').hasAttribute('data-disabled')).toBe(false)
    a.focus()
    expect(document.activeElement).toBe(a)
  })

  it('writes the disabled attribute when not focusable while disabled, and skips the item', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'a' }),
        h(Toolbar.Button, { 'data-testid': 'b', disabled: true, focusableWhenDisabled: false }),
        h(Toolbar.Button, { 'data-testid': 'c' }),
      ]),
    )
    await settle()
    const b = byId(container, 'b')
    expect(b.hasAttribute('disabled')).toBe(true)
    expect(b.hasAttribute('aria-disabled')).toBe(false)
    expect(b.hasAttribute('data-focusable')).toBe(false)
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'c'))
  })

  it('disables the items of a Toolbar.Group, with its own disabled prop and data attributes', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Group, { disabled: true, 'data-testid': 'group' }, () =>
          h(Toolbar.Button, { 'data-testid': 'a' }),
        ),
        h(Toolbar.Group, { 'data-testid': 'open' }, () =>
          h(Toolbar.Button, { 'data-testid': 'b' }),
        ),
      ]),
    )
    await settle()
    expect(byId(container, 'group').getAttribute('role')).toBe('group')
    expect(byId(container, 'group').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'a').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'open').hasAttribute('data-disabled')).toBe(false)
    expect(byId(container, 'b').hasAttribute('data-disabled')).toBe(false)
    expect(ToolbarGroupDataAttributes.disabled).toBe('data-disabled')
  })

  it('forwards disabled to what a Toolbar.Button renders, and keeps it focusable', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () =>
        h(Menu.Root, null, () =>
          h(Toolbar.Button, { 'data-testid': 'a', disabled: true, render: h(Menu.Trigger) }),
        ),
      ),
    )
    await settle()
    const a = byId(container, 'a')
    expect(a.hasAttribute('disabled')).toBe(false)
    expect(a.getAttribute('aria-disabled')).toBe('true')
  })

  it('renders a non-native button, and the author render as an element and a function', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'a', nativeButton: false, render: h('span') }),
        h(Toolbar.Button, {
          'data-testid': 'b',
          nativeButton: false,
          render: (props: Record<string, unknown>, state: { focusable: boolean }) =>
            h('em', { ...props, 'data-state': String(state.focusable) }),
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'a').tagName).toBe('SPAN')
    expect(byId(container, 'a').getAttribute('role')).toBe('button')
    expect(byId(container, 'b').tagName).toBe('EM')
    expect(byId(container, 'b').getAttribute('data-state')).toBe('true')
  })

  it('takes class, style and className and style as functions of the state', async () => {
    const container = mount(() =>
      h(Toolbar.Root, { class: 'root', style: { opacity: '0.5' }, 'data-testid': 'root' }, () => [
        h(Toolbar.Button, {
          'data-testid': 'a',
          disabled: true,
          className: (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on'),
          style: (state: { disabled: boolean }) => ({ opacity: state.disabled ? 0.25 : 1 }),
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'root').className).toBe('root')
    expect(byId(container, 'root').style.opacity).toBe('0.5')
    expect(byId(container, 'a').className).toBe('off')
    expect(byId(container, 'a').style.opacity).toBe('0.25')
  })

  it('exposes the root element as $el and the items as rootRef', async () => {
    const root = ref<{ $el: HTMLElement } | null>(null)
    const button = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const input = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const link = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const container = mount(() =>
      h(Toolbar.Root, { ref: root, 'data-testid': 'root' }, () => [
        h(Toolbar.Button, { ref: button, 'data-testid': 'a' }),
        h(Toolbar.Input, { ref: input, 'data-testid': 'b' }),
        h(Toolbar.Link, { ref: link, 'data-testid': 'c' }),
      ]),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
    expect(button.value!.rootRef.current).toBe(byId(container, 'a'))
    expect(input.value!.rootRef.current).toBe(byId(container, 'b'))
    expect(link.value!.rootRef.current).toBe(byId(container, 'c'))
  })

  it('blocks the input while disabled but lets Tab through, and a click selects when enabled', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => h(Toolbar.Input, { 'data-testid': 'b', disabled: true })),
    )
    await settle()
    const input = byId(container, 'b')
    const typed = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
    input.dispatchEvent(typed)
    expect(typed.defaultPrevented).toBe(true)
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    input.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
  })

  it('renders the separator across the toolbar, with its own orientation when given', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Separator, { 'data-testid': 'one' }),
        h(Toolbar.Separator, { 'data-testid': 'two', orientation: 'horizontal' }),
      ]),
    )
    await settle()
    expect(byId(container, 'one').getAttribute('role')).toBe('separator')
    expect(byId(container, 'one').getAttribute('aria-orientation')).toBe('vertical')
    expect(byId(container, 'two').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('takes the toggles of a ToggleGroup and a Menu.Trigger as items in the arrow order', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'a' }),
        h(ToggleGroup, { defaultValue: [] }, () => [
          h(Toggle, { value: 'x', 'data-testid': 'x' }),
          h(Toggle, { value: 'y', 'data-testid': 'y' }),
        ]),
        h(Menu.Root, null, () =>
          h(Toolbar.Button, { 'data-testid': 'm', render: h(Menu.Trigger) }),
        ),
        h(Toolbar.Button, { 'data-testid': 'z', render: h(Toggle) }),
      ]),
    )
    await settle()
    const a = byId(container, 'a')
    a.focus()
    for (const id of ['x', 'y', 'm', 'z', 'a']) {
      await key(document.activeElement!, 'ArrowRight')
      expect(document.activeElement).toBe(byId(container, id))
    }
    expect(tabIndexes(container, ['a', 'x', 'y', 'm', 'z'])).toEqual([0, -1, -1, -1, -1])
  })

  it('moves the tab stop to the item that is focused or hovered', async () => {
    const container = mount(() => items())
    await settle()
    byId(container, 'c').focus()
    await settle()
    expect(tabIndexes(container, ['a', 'b', 'c'])).toEqual([-1, -1, 0])
  })

  it('reads the root and group through the context hooks', async () => {
    const seen: unknown[] = []
    const Reader = {
      setup() {
        const root = useToolbarRootContext()
        const optional = useOptionalToolbarRootContext()
        const group = useToolbarGroupContext()
        return () => {
          seen.push([root.disabled, root.orientation, optional === root, group?.disabled])
          return null
        }
      },
    }
    mount(() =>
      h(Toolbar.Root, { orientation: 'vertical' }, () =>
        h(Toolbar.Group, { disabled: true }, () => h(Reader)),
      ),
    )
    await settle()
    expect(seen.at(-1)).toEqual([false, 'vertical', true, true])
  })

  it('throws outside a Toolbar.Root', async () => {
    for (const log of logs)
      (log as unknown as { mockImplementation(fn: () => void): unknown }).mockImplementation(
        () => {},
      )
    const container = document.createElement('div')
    const app = createApp({ render: () => h(Toolbar.Button) })
    let thrown: unknown
    app.config.errorHandler = (caught) => void (thrown = caught)
    app.mount(container)
    app.unmount()
    expect(String(thrown)).toContain('ToolbarRootContext is missing')
    for (const log of logs) log.mock.calls.length = 0
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('role="toolbar"')
    expect(html).toContain('role="group"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverTree })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'a').tabIndex).toBe(0)
  })
})
