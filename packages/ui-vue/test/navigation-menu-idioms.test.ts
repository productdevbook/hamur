import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NavigationMenu,
  useNavigationMenuPositionerContext,
  useNavigationMenuRootContext,
} from '../src/navigation-menu'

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
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}

interface Options {
  root?: Record<string, unknown>
  trigger?: Record<string, unknown>
  content?: Record<string, unknown>
  link?: Record<string, unknown>
  portal?: Record<string, unknown>
  extra?: () => VNode | null
}

const menu = ({ root, trigger, content, link, portal, extra }: Options = {}) =>
  h(NavigationMenu.Root, { 'data-testid': 'root', ...root }, () => [
    h(NavigationMenu.List, { 'data-testid': 'list' }, () => [
      h(NavigationMenu.Item, { value: 'one', 'data-testid': 'item-1' }, () => [
        h(NavigationMenu.Trigger, { 'data-testid': 'trigger-1', ...trigger }, () => [
          'One',
          h(NavigationMenu.Icon, { 'data-testid': 'icon-1' }),
        ]),
        h(NavigationMenu.Content, { 'data-testid': 'content-1', ...content }, () => [
          h(NavigationMenu.Link, { href: '#one', 'data-testid': 'link-1', ...link }, () => 'Link'),
          extra?.() ?? null,
        ]),
      ]),
      h(NavigationMenu.Item, { value: 'two' }, () => [
        h(NavigationMenu.Trigger, { 'data-testid': 'trigger-2' }, () => 'Two'),
        h(NavigationMenu.Content, { 'data-testid': 'content-2' }, () => 'Content two'),
      ]),
      h(NavigationMenu.Item, null, () =>
        h(NavigationMenu.Link, { href: '#plain', 'data-testid': 'plain', active: true }, () => 'P'),
      ),
    ]),
    h(NavigationMenu.Portal, { ...portal }, () => [
      h(NavigationMenu.Backdrop, { 'data-testid': 'backdrop' }),
      h(NavigationMenu.Positioner, { 'data-testid': 'positioner', sideOffset: 8 }, () =>
        h(NavigationMenu.Popup, { 'data-testid': 'popup' }, () => [
          h(NavigationMenu.Arrow, { 'data-testid': 'arrow' }),
          h(NavigationMenu.Viewport, { 'data-testid': 'viewport' }),
        ]),
      ),
    ]),
  ])

const rect = (left: number) =>
  ({
    left,
    top: 0,
    right: left + 80,
    bottom: 30,
    width: 80,
    height: 30,
    x: left,
    y: 0,
  }) as DOMRect

const tree = () => menu({ root: { defaultValue: 'one' }, content: { keepMounted: true } })

const thrown = async (render: () => VNode) => {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  let caught: unknown
  app.config.errorHandler = (error) => void (caught = error)
  app.mount(container)
  await settle()
  app.unmount()
  container.remove()
  for (const log of logs) log.mock.calls.length = 0
  return String(caught)
}

describe('NavigationMenu idioms', () => {
  it('renders the structure and the open state attributes', async () => {
    mount(() => menu())
    await settle()
    expect(byId('root').tagName).toBe('NAV')
    expect(byId('list').tagName).toBe('UL')
    expect(byId('item-1').tagName).toBe('LI')
    expect(byId('root').hasAttribute('data-open')).toBe(false)
    expect(byId('list').hasAttribute('data-open')).toBe(false)
    expect(byId('content-1')).toBe(null)
    const trigger = byId('trigger-1')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('icon-1').getAttribute('aria-hidden')).toBe('true')
    expect(byId('icon-1').textContent).toBe('▼')

    await press(trigger)
    expect(byId('root').hasAttribute('data-open')).toBe(true)
    expect(byId('list').hasAttribute('data-open')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(trigger.hasAttribute('data-pressed')).toBe(true)
    expect(trigger.getAttribute('aria-controls')).toBe(byId('popup').id)
    expect(byId('popup').tagName).toBe('NAV')
    expect(byId('popup').getAttribute('tabindex')).toBe('-1')
    expect(byId('popup').hasAttribute('data-open')).toBe(true)
    expect(byId('positioner').getAttribute('role')).toBe('presentation')
    expect(byId('backdrop').getAttribute('role')).toBe('presentation')
    expect(byId('arrow').getAttribute('aria-hidden')).toBe('true')
    expect(byId('content-1').hasAttribute('data-open')).toBe(true)
    expect(byId('viewport').contains(byId('content-1'))).toBe(true)
    expect(byId('link-1').hasAttribute('data-active')).toBe(false)
    expect(byId('plain').getAttribute('aria-current')).toBe('page')
    expect(byId('plain').hasAttribute('data-active')).toBe(true)
  })

  it('reports value changes with v-model:value and valueChange, and honours cancel', async () => {
    const value = ref<unknown>(null)
    const changes: [unknown, { reason: string; preventUnmountOnClose: unknown }][] = []
    let cancel = false
    mount(() =>
      menu({
        root: {
          value: value.value,
          'onUpdate:value': (next: unknown) => (value.value = next),
          onValueChange: (next: unknown, details: any) => {
            changes.push([next, details])
            if (cancel) details.cancel()
          },
        },
      }),
    )
    await settle()
    await press(byId('trigger-1'))
    expect(value.value).toBe('one')
    expect(changes[0][0]).toBe('one')
    expect(changes[0][1].reason).toBe('trigger-press')
    expect(typeof changes[0][1].preventUnmountOnClose).toBe('function')
    await press(byId('trigger-2'))
    expect(value.value).toBe('two')
    cancel = true
    await press(byId('trigger-1'))
    expect(changes.at(-1)![0]).toBe('one')
    expect(value.value).toBe('two')
    expect(byId('trigger-2').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens from defaultValue and reports a close from the trigger', async () => {
    const onValueChange = vi.fn()
    mount(() => menu({ root: { defaultValue: 'two', onValueChange } }))
    await settle()
    expect(byId('trigger-2').getAttribute('aria-expanded')).toBe('true')
    expect(byId('viewport').contains(byId('content-2'))).toBe(true)
    await press(byId('trigger-2'))
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(byId('trigger-2').getAttribute('aria-expanded')).toBe('false')
    expect(byId('content-2')).toBe(null)
  })

  it('ignores a press on a disabled trigger', async () => {
    const onValueChange = vi.fn()
    mount(() => menu({ root: { onValueChange }, trigger: { disabled: true } }))
    await settle()
    expect(byId('trigger-1').hasAttribute('data-disabled')).toBe(true)
    await press(byId('trigger-1'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('false')
  })

  it('renders a trigger that is not a native button as role="button"', async () => {
    mount(() => menu({ trigger: { nativeButton: false, render: h('div') } }))
    await settle()
    expect(byId('trigger-1').tagName).toBe('DIV')
    expect(byId('trigger-1').getAttribute('role')).toBe('button')
    expect(byId('trigger-1').hasAttribute('type')).toBe(false)
    await press(byId('trigger-1'))
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('true')
  })

  it('gives the state to the default slots and to class, style and render functions', async () => {
    const slots: Record<string, unknown> = {}
    mount(() =>
      h(
        NavigationMenu.Root,
        {
          'data-testid': 'root',
          className: (state: { open: boolean }) => `root-${state.open}`,
        },
        {
          default: (state: unknown) => {
            slots.root = state
            return [
              h(NavigationMenu.List, null, () =>
                h(NavigationMenu.Item, { value: 'one' }, () => [
                  h(
                    NavigationMenu.Trigger,
                    {
                      'data-testid': 'trigger',
                      className: (own: { open: boolean }) => `trigger-${own.open}`,
                      style: (own: { open: boolean }) => ({ opacity: own.open ? '0.5' : '1' }),
                    },
                    {
                      default: (given: unknown) => {
                        slots.trigger = given
                        return 'One'
                      },
                    },
                  ),
                  h(
                    NavigationMenu.Content,
                    {
                      'data-testid': 'content',
                      className: (own: { open: boolean }) => `content-${own.open}`,
                    },
                    {
                      default: (given: unknown) => {
                        slots.content = given
                        return 'Content'
                      },
                    },
                  ),
                ]),
              ),
              h(NavigationMenu.Portal, null, () =>
                h(NavigationMenu.Positioner, null, () =>
                  h(NavigationMenu.Popup, null, () => h(NavigationMenu.Viewport)),
                ),
              ),
            ]
          },
        },
      ),
    )
    await settle()
    expect(byId('root').className).toBe('root-false')
    expect(byId('trigger').className).toBe('trigger-false')
    expect(byId('trigger').style.opacity).toBe('1')
    expect(slots.root).toMatchObject({ open: false, nested: false })
    expect(slots.trigger).toMatchObject({ open: false, disabled: false })
    await press(byId('trigger'))
    expect(byId('root').className).toBe('root-true')
    expect(byId('trigger').className).toBe('trigger-true')
    expect(byId('trigger').style.opacity).toBe('0.5')
    expect(byId('content').className).toBe('content-true')
    expect(slots.root).toMatchObject({ open: true, nested: false })
    expect(slots.trigger).toMatchObject({ open: true, disabled: false })
    expect(slots.content).toMatchObject({ open: true })
  })

  it('renders a part as another element with an element or a function render prop', async () => {
    mount(() =>
      menu({
        root: { render: h('div') },
        trigger: {
          render: (props: Record<string, unknown>, state: { open: boolean }) =>
            h('a', { ...props, 'data-state': String(state.open) }),
        },
      }),
    )
    await settle()
    expect(byId('root').tagName).toBe('DIV')
    expect(byId('trigger-1').tagName).toBe('A')
    expect(byId('trigger-1').getAttribute('data-state')).toBe('false')
    await press(byId('trigger-1'))
    expect(byId('trigger-1').getAttribute('data-state')).toBe('true')
  })

  it('exposes the element as $el on a template ref', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const trigger = ref<{ $el: Element } | null>(null)
    const content = ref<{ $el: Element } | null>(null)
    mount(() =>
      menu({
        root: { ref: root },
        trigger: { ref: trigger },
        content: { ref: content },
      }),
    )
    await settle()
    expect(root.value?.$el).toBe(byId('root'))
    expect(trigger.value?.$el).toBe(byId('trigger-1'))
    await press(byId('trigger-1'))
    expect(content.value?.$el).toBe(byId('content-1'))
  })

  it('reads the root and the positioner context, and throws outside them', async () => {
    let root: ReturnType<typeof useNavigationMenuRootContext> | undefined
    let positioner: ReturnType<typeof useNavigationMenuPositionerContext> | undefined
    const RootReader = defineComponent({
      setup() {
        root = useNavigationMenuRootContext()
        return () => null
      },
    })
    const PositionerReader = defineComponent({
      setup() {
        positioner = useNavigationMenuPositionerContext()
        return () => null
      },
    })
    mount(() =>
      menu({
        extra: () => h(RootReader),
      }),
    )
    await settle()
    await press(byId('trigger-1'))
    expect(root?.open).toBe(true)
    expect(root?.value).toBe('one')
    expect(root?.nested).toBe(false)
    expect(root?.orientation).toBe('horizontal')
    expect(typeof root?.setValue).toBe('function')

    mount(() =>
      h(NavigationMenu.Root, { value: 'test' }, () =>
        h(NavigationMenu.Portal, null, () =>
          h(NavigationMenu.Positioner, null, () => h(PositionerReader)),
        ),
      ),
    )
    await settle()
    expect(positioner).toBeDefined()
    expect('side' in positioner!).toBe(true)

    expect(useNavigationMenuRootContext).toBeTypeOf('function')
    const message = await thrown(() =>
      h(defineComponent({ setup: () => (useNavigationMenuRootContext(), () => null) })),
    )
    expect(message).toContain('NavigationMenuRootContext is missing')
    const optional = await thrown(() =>
      h(
        defineComponent({
          setup() {
            expect(useNavigationMenuRootContext(true)).toBeUndefined()
            expect(useNavigationMenuPositionerContext(true)).toBeUndefined()
            return () => null
          },
        }),
      ),
    )
    expect(optional).toBe('undefined')
    expect(
      await thrown(() =>
        h(defineComponent({ setup: () => (useNavigationMenuPositionerContext(), () => null) })),
      ),
    ).toContain('NavigationMenuPositionerContext is missing')
  })

  it('names its missing contexts', async () => {
    expect(await thrown(() => h(NavigationMenu.List))).toContain(
      'NavigationMenuRootContext is missing',
    )
    expect(
      await thrown(() =>
        h(NavigationMenu.Root, null, () => h(NavigationMenu.Trigger, null, () => 'Trigger')),
      ),
    ).toContain('NavigationMenuItem parts must be used within a <NavigationMenu.Item>')
    expect(
      await thrown(() =>
        h(NavigationMenu.Root, { value: 'test' }, () => h(NavigationMenu.Positioner)),
      ),
    ).toBe('undefined') // Decision 91: a Positioner without its Portal renders in place.
    expect(
      await thrown(() =>
        h(NavigationMenu.Root, { value: 'test' }, () =>
          h(NavigationMenu.Portal, null, () => h(NavigationMenu.Popup)),
        ),
      ),
    ).toContain('NavigationMenuPositionerContext is missing')
  })

  it('closes on Escape and on an outside press, with their reasons', async () => {
    const onValueChange = vi.fn()
    mount(() => menu({ root: { onValueChange } }))
    await settle()
    await press(byId('trigger-1'))
    await key(document.body, 'Escape')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('false')

    await press(byId('trigger-1'))
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('true')
    await press(document.body)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('outside-press')
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('false')
  })

  it('opens the hovered item after the delay', async () => {
    const onValueChange = vi.fn()
    mount(() => menu({ root: { onValueChange, delay: 10 } }))
    await settle()
    byId('trigger-1').dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    byId('trigger-1').dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 80))
    await settle()
    expect(onValueChange.mock.calls[0]?.[0]).toBe('one')
    expect(onValueChange.mock.calls[0]?.[1].reason).toBe('trigger-hover')
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens with ArrowDown and moves between the list items with the arrows', async () => {
    mount(() => menu())
    await settle()
    const first = byId('trigger-1')
    first.focus()
    await settle()
    await key(first, 'ArrowRight')
    expect(document.activeElement).toBe(byId('trigger-2'))
    await key(byId('trigger-2'), 'ArrowLeft')
    expect(document.activeElement).toBe(first)
    await key(first, 'ArrowDown')
    expect(first.getAttribute('aria-expanded')).toBe('true')
  })

  it('gives actionsRef close and unmount, and reports the completed close', async () => {
    const actionsRef: { current: any } = { current: null }
    const onValueChange = vi.fn()
    const onOpenChangeComplete = vi.fn()
    mount(() =>
      menu({ root: { actionsRef, onValueChange, onOpenChangeComplete, defaultValue: 'one' } }),
    )
    await settle()
    expect(typeof actionsRef.current?.close).toBe('function')
    expect(typeof actionsRef.current?.unmount).toBe('function')
    actionsRef.current.close()
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('imperative-action')
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('false')
    expect(onOpenChangeComplete.mock.calls.at(-1)).toEqual([false])
  })

  it('keeps content and the portal mounted while closed with keepMounted', async () => {
    mount(() => menu({ content: { keepMounted: true }, portal: { keepMounted: true } }))
    await settle()
    expect(byId('content-1')).not.toBe(null)
    expect(byId('content-1').hasAttribute('hidden')).toBe(true)
    expect(byId('positioner')).not.toBe(null)
    expect(byId('positioner').hasAttribute('hidden')).toBe(true)
    await press(byId('trigger-1'))
    expect(byId('content-1').hasAttribute('hidden')).toBe(false)
    expect(byId('viewport').contains(byId('content-1'))).toBe(true)
  })

  it('sets the activation direction on the content', async () => {
    mount(() => menu())
    await settle()
    byId('trigger-1').getBoundingClientRect = () => rect(0)
    byId('trigger-2').getBoundingClientRect = () => rect(100)
    await press(byId('trigger-1'))
    await key(byId('trigger-2'), 'ArrowDown')
    expect(byId('content-2').getAttribute('data-activation-direction')).toBe('right')
  })

  it('closes from a link with closeOnClick and marks the link', async () => {
    const onValueChange = vi.fn()
    mount(() => menu({ root: { onValueChange }, link: { closeOnClick: true, active: true } }))
    await settle()
    await press(byId('trigger-1'))
    expect(byId('link-1').getAttribute('aria-current')).toBe('page')
    byId('link-1').addEventListener('click', (event) => event.preventDefault())
    await press(byId('link-1'))
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('link-press')
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('false')
  })

  it('moves the content into an inline viewport when there is no positioner', async () => {
    mount(() =>
      h(NavigationMenu.Root, null, () => [
        h(NavigationMenu.List, null, () =>
          h(NavigationMenu.Item, { value: 'one' }, () => [
            h(NavigationMenu.Trigger, { 'data-testid': 'trigger' }, () => 'One'),
            h(NavigationMenu.Content, { 'data-testid': 'content' }, () => 'Content'),
          ]),
        ),
        h(NavigationMenu.Viewport, { 'data-testid': 'viewport' }),
      ]),
    )
    await settle()
    expect(byId('content')).toBe(null)
    await press(byId('trigger'))
    expect(byId('viewport').contains(byId('content'))).toBe(true)
  })

  it('renders a nested menu as a div', async () => {
    mount(() =>
      menu({
        root: { defaultValue: 'one' },
        extra: () =>
          h(NavigationMenu.Root, { 'data-testid': 'nested' }, () =>
            h(NavigationMenu.List, null, () =>
              h(NavigationMenu.Item, { value: 'inner' }, () =>
                h(NavigationMenu.Trigger, { 'data-testid': 'inner-trigger' }, () => 'Inner'),
              ),
            ),
          ),
      }),
    )
    await settle()
    expect(byId('nested').tagName).toBe('DIV')
    expect(byId('nested').hasAttribute('data-nested')).toBe(true)
    expect(byId('root').hasAttribute('data-nested')).toBe(false)
    expect(byId('viewport').contains(byId('nested'))).toBe(true)
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('aria-expanded="true"')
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
    expect(byId('trigger-1').getAttribute('aria-expanded')).toBe('true')
  })
})
