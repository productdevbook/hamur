import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Menu } from '../src/menu'
import { Menubar, useMenubarContext } from '../src/menubar'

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
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}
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

const menu = (name: string, extra: Record<string, unknown> = {}) =>
  h(Menu.Root, extra, () => [
    h(Menu.Trigger, { 'data-testid': name }, () => name),
    h(Menu.Portal, null, () =>
      h(Menu.Positioner, null, () =>
        h(Menu.Popup, { 'data-testid': `${name}-popup` }, () =>
          h(Menu.Item, { 'data-testid': `${name}-item` }, () => 'Item'),
        ),
      ),
    ),
  ])

const bar = (rootProps: Record<string, unknown> = {}, slot?: () => VNode[]) =>
  h(
    Menubar,
    { 'data-testid': 'bar', ...rootProps },
    slot ?? (() => [menu('a'), menu('b'), menu('c')]),
  )

const tree = () => bar({ id: 'ssr-bar' })

describe('Menubar idioms', () => {
  it('renders the role, orientation and state attributes', async () => {
    mount(() => bar())
    await settle()
    const root = byId('bar')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('menubar')
    expect(root.getAttribute('aria-orientation')).toBe('horizontal')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-modal')).toBe(true)
    expect(root.hasAttribute('data-has-submenu-open')).toBe(false)
    expect(root.id).not.toBe('')
  })

  it('takes the author id', async () => {
    mount(() => bar({ id: 'my-bar' }))
    await settle()
    expect(byId('bar').id).toBe('my-bar')
  })

  it('drops data-modal when not modal and reflects a vertical orientation', async () => {
    mount(() => bar({ modal: false, orientation: 'vertical' }))
    await settle()
    expect(byId('bar').hasAttribute('data-modal')).toBe(false)
    expect(byId('bar').getAttribute('aria-orientation')).toBe('vertical')
    expect(byId('bar').getAttribute('data-orientation')).toBe('vertical')
  })

  it('makes the triggers menuitems with one tab stop', async () => {
    mount(() => bar())
    await settle()
    expect(byId('a').getAttribute('role')).toBe('menuitem')
    expect(['a', 'b', 'c'].map((id) => byId(id).tabIndex)).toEqual([0, -1, -1])
  })

  it('moves focus along the bar with the arrows, Home and End, and loops', async () => {
    mount(() => bar())
    await settle()
    byId('a').focus()
    await key(byId('a'), 'ArrowRight')
    expect(document.activeElement).toBe(byId('b'))
    expect(['a', 'b', 'c'].map((id) => byId(id).tabIndex)).toEqual([-1, 0, -1])
    await key(byId('b'), 'End')
    expect(document.activeElement).toBe(byId('c'))
    await key(byId('c'), 'ArrowRight')
    expect(document.activeElement).toBe(byId('a'))
    await key(byId('a'), 'ArrowLeft')
    expect(document.activeElement).toBe(byId('c'))
    await key(byId('c'), 'Home')
    expect(document.activeElement).toBe(byId('a'))
  })

  it('does not loop with loopFocus false', async () => {
    mount(() => bar({ loopFocus: false }))
    await settle()
    byId('a').focus()
    await key(byId('a'), 'ArrowLeft')
    expect(document.activeElement).toBe(byId('a'))
    await key(byId('a'), 'End')
    await key(byId('c'), 'ArrowRight')
    expect(document.activeElement).toBe(byId('c'))
  })

  it('uses the vertical arrows when vertical', async () => {
    mount(() => bar({ orientation: 'vertical' }))
    await settle()
    byId('a').focus()
    await key(byId('a'), 'ArrowDown')
    expect(document.activeElement).toBe(byId('b'))
  })

  it('reverses the horizontal arrows in rtl', async () => {
    mount(() => h(DirectionProvider, { direction: 'rtl' }, () => bar()))
    await settle()
    byId('a').focus()
    await key(byId('a'), 'ArrowLeft')
    expect(document.activeElement).toBe(byId('b'))
  })

  it('disables the triggers with the menubar', async () => {
    mount(() => bar({ disabled: true }))
    await settle()
    for (const id of ['a', 'b', 'c']) {
      expect(byId(id).hasAttribute('data-disabled')).toBe(true)
    }
    await press(byId('a'))
    expect(document.querySelector('[data-testid="a-popup"]')).toBe(null)
  })

  it('follows a changing disabled prop', async () => {
    const disabled = ref(false)
    mount(() => bar({ disabled: disabled.value }))
    await settle()
    expect(byId('a').hasAttribute('data-disabled')).toBe(false)
    disabled.value = true
    await settle()
    expect(byId('a').hasAttribute('data-disabled')).toBe(true)
  })

  it('opens a menu on press, sets data-has-submenu-open and clears it on close', async () => {
    mount(() => bar())
    await settle()
    await press(byId('a'))
    expect(byId('a-popup')).not.toBe(null)
    expect(byId('bar').hasAttribute('data-has-submenu-open')).toBe(true)
    await key(byId('a-popup'), 'Escape')
    expect(document.querySelector('[data-testid="a-popup"]')).toBe(null)
    expect(byId('bar').hasAttribute('data-has-submenu-open')).toBe(false)
  })

  it('hands the open menu to the next trigger with the arrows', async () => {
    mount(() => bar())
    await settle()
    await press(byId('a'))
    expect(byId('a-popup')).not.toBe(null)
    await key(byId('a-popup'), 'ArrowRight')
    await settle()
    expect(byId('b-popup')).not.toBe(null)
    expect(document.querySelector('[data-testid="a-popup"]')).toBe(null)
  })

  it("opens the hovered trigger's menu while a menu is open", async () => {
    mount(() => bar())
    await settle()
    await press(byId('a'))
    byId('c').dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    await settle()
    expect(byId('c-popup')).not.toBe(null)
    expect(document.querySelector('[data-testid="a-popup"]')).toBe(null)
  })

  it('gives the state to the default slot and to class, style and render functions', async () => {
    let slotState: unknown
    mount(() =>
      h(
        Menubar,
        {
          'data-testid': 'bar',
          className: (state: { orientation: string }) => `o-${state.orientation}`,
          style: (state: { modal: boolean }) => ({ opacity: state.modal ? '0.5' : '1' }),
          orientation: 'vertical',
        },
        {
          default: (state: unknown) => {
            slotState = state
            return menu('a')
          },
        },
      ),
    )
    await settle()
    expect(byId('bar').className).toBe('o-vertical')
    expect(byId('bar').style.opacity).toBe('0.5')
    expect(slotState).toEqual({ orientation: 'vertical', modal: true, hasSubmenuOpen: false })
  })

  it('renders as another element with an element or a function render prop', async () => {
    mount(() => h(Menubar, { 'data-testid': 'bar', render: h('nav') }, () => menu('a')))
    await settle()
    expect(byId('bar').tagName).toBe('NAV')
    expect(byId('bar').getAttribute('role')).toBe('menubar')
    for (const cleanup of cleanups.splice(0)) cleanup()
    mount(() =>
      h(
        Menubar,
        {
          'data-testid': 'bar',
          render: (props: Record<string, unknown>, state: { orientation: string }) =>
            h('section', { ...props, 'data-state': state.orientation }),
        },
        () => menu('a'),
      ),
    )
    await settle()
    expect(byId('bar').tagName).toBe('SECTION')
    expect(byId('bar').getAttribute('data-state')).toBe('horizontal')
  })

  it('exposes the element as $el on a template ref', async () => {
    const instance = ref<{ $el: Element } | null>(null)
    mount(() => h(Menubar, { ref: instance, 'data-testid': 'bar' }, () => menu('a')))
    await settle()
    expect(instance.value?.$el).toBe(byId('bar'))
  })

  it('gives the context to the components below it and throws outside one', async () => {
    let context: ReturnType<typeof useMenubarContext> | undefined
    const Reader = defineComponent({
      setup() {
        context = useMenubarContext()
        return () => null
      },
    })
    mount(() => bar({ modal: false }, () => [h(Reader)]))
    await settle()
    expect(context?.modal).toBe(false)
    expect(context?.disabled).toBe(false)
    expect(context?.orientation).toBe('horizontal')

    const container = document.createElement('div')
    const app = createApp({
      render: () => h(defineComponent({ setup: () => (useMenubarContext(), () => null) })),
    })
    let thrown: unknown
    app.config.errorHandler = (caught) => void (thrown = caught)
    app.mount(container)
    app.unmount()
    expect(String(thrown)).toContain('MenubarContext is missing')
    for (const log of logs) log.mock.calls.length = 0
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('role="menubar"')
    expect(html).toContain('id="ssr-bar"')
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
    expect(byId('a').tabIndex).toBe(0)
    expect(byId('a').getAttribute('role')).toBe('menuitem')
  })
})
