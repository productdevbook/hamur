import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  Accordion,
  AccordionPanelCssVars,
  useAccordionItemContext,
  useAccordionRootContext,
} from '../src/accordion'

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
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}

const item = (value: string, itemProps: Record<string, unknown> = {}) =>
  h(Accordion.Item, { value, 'data-testid': `item-${value}`, ...itemProps }, () => [
    h(Accordion.Header, { 'data-testid': `header-${value}` }, () =>
      h(Accordion.Trigger, { 'data-testid': `trigger-${value}` }, () => value),
    ),
    h(Accordion.Panel, { 'data-testid': `panel-${value}` }, () => `Panel ${value}`),
  ])

const accordion = (rootProps: Record<string, unknown> = {}, disabledItem?: string) =>
  h(Accordion.Root, { 'data-testid': 'root', ...rootProps }, () =>
    ['a', 'b', 'c'].map((value) => item(value, { disabled: value === disabledItem })),
  )

const serverTree = () => accordion({ defaultValue: ['b'] })

describe('Accordion: the idioms of the Accordion before the primitive', () => {
  it('renders the state attributes of the root, the items, the headers and the triggers', async () => {
    const container = mount(() => accordion({ defaultValue: ['b'], orientation: 'horizontal' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const a = byId(container, 'item-a')
    const b = byId(container, 'item-b')
    expect(a.tagName).toBe('DIV')
    expect([a, b].map((element) => element.getAttribute('data-index'))).toEqual(['0', '1'])
    expect(a.hasAttribute('data-closed')).toBe(true)
    expect(b.hasAttribute('data-open')).toBe(true)
    expect(byId(container, 'header-b').tagName).toBe('H3')
    expect(byId(container, 'header-b').hasAttribute('data-open')).toBe(true)
    expect(byId(container, 'trigger-b').hasAttribute('data-panel-open')).toBe(true)
    expect(byId(container, 'trigger-a').hasAttribute('data-panel-open')).toBe(false)
    expect(byId(container, 'trigger-b').getAttribute('data-index')).toBe('1')
  })

  it('links the trigger and the panel, with the author ids and with an empty one', async () => {
    const container = mount(() =>
      h(Accordion.Root, { defaultValue: ['x', 'y'], multiple: true }, () => [
        h(Accordion.Item, { value: 'x' }, () => [
          h(Accordion.Header, null, () =>
            h(Accordion.Trigger, { id: 'my-trigger', 'data-testid': 'tx' }),
          ),
          h(Accordion.Panel, { id: 'my-panel', 'data-testid': 'px' }),
        ]),
        h(Accordion.Item, { value: 'y' }, () => [
          h(Accordion.Header, null, () => h(Accordion.Trigger, { id: '', 'data-testid': 'ty' })),
          h(Accordion.Panel, { id: '', 'data-testid': 'py' }),
        ]),
      ]),
    )
    await settle()
    expect(byId(container, 'tx').id).toBe('my-trigger')
    expect(byId(container, 'px').id).toBe('my-panel')
    expect(byId(container, 'tx').getAttribute('aria-controls')).toBe('my-panel')
    expect(byId(container, 'px').getAttribute('aria-labelledby')).toBe('my-trigger')
    const trigger = byId(container, 'ty')
    const panel = byId(container, 'py')
    expect(trigger.id).not.toBe('')
    expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id)
  })

  it('reports the item change, then the value change, with the reason and the event', async () => {
    const order: string[] = []
    const details: any[] = []
    const container = mount(() =>
      h(
        Accordion.Root,
        {
          onValueChange: (value: string[], eventDetails: any) => {
            order.push(`value ${value.join()}`)
            details.push(eventDetails)
          },
        },
        () => [
          h(Accordion.Item, { value: 'a', onOpenChange: () => order.push('item') }, () => [
            h(Accordion.Header, null, () => h(Accordion.Trigger, { 'data-testid': 'ta' })),
            h(Accordion.Panel, { 'data-testid': 'pa' }),
          ]),
        ],
      ),
    )
    await settle()
    await press(byId(container, 'ta'))
    expect(order).toEqual(['item', 'value a'])
    expect(details[0].reason).toBe('trigger-press')
    expect(details[0].event).toBeInstanceOf(Event)
    expect(byId(container, 'ta').getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps the value when the item or the root cancels, and a controlled value follows the parent', async () => {
    const cancelItem = mount(() =>
      h(Accordion.Root, { defaultValue: [] }, () =>
        h(
          Accordion.Item,
          { value: 'a', onOpenChange: (_: boolean, details: any) => details.cancel() },
          () => h(Accordion.Header, null, () => h(Accordion.Trigger, { 'data-testid': 'ta' })),
        ),
      ),
    )
    const cancelRoot = mount(() =>
      h(Accordion.Root, { onValueChange: (_: string[], details: any) => details.cancel() }, () =>
        item('a'),
      ),
    )
    const value = ref<string[]>([])
    const model = vi.fn()
    const controlled = mount(() => accordion({ value: value.value, 'onUpdate:value': model }))
    await settle()
    await press(byId(cancelItem, 'ta'))
    await press(byId(cancelRoot, 'trigger-a'))
    expect(byId(cancelItem, 'ta').getAttribute('aria-expanded')).toBe('false')
    expect(byId(cancelRoot, 'trigger-a').getAttribute('aria-expanded')).toBe('false')
    await press(byId(controlled, 'trigger-c'))
    expect(model).toHaveBeenCalledWith(['c'])
    expect(byId(controlled, 'trigger-c').getAttribute('aria-expanded')).toBe('false')
    value.value = ['a']
    await settle()
    expect(byId(controlled, 'trigger-a').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens several items with multiple, and closes the other one without it', async () => {
    const single = mount(() => accordion({ defaultValue: ['a'] }))
    const multiple = mount(() => accordion({ defaultValue: ['a'], multiple: true }))
    await settle()
    await press(byId(single, 'trigger-b'))
    await press(byId(multiple, 'trigger-b'))
    expect(byId(single, 'trigger-a').getAttribute('aria-expanded')).toBe('false')
    expect(byId(multiple, 'trigger-a').getAttribute('aria-expanded')).toBe('true')
    expect(byId(multiple, 'trigger-b').getAttribute('aria-expanded')).toBe('true')
  })

  it('ignores a disabled root, item and trigger, and marks them', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => [
      accordion({ disabled: true, onValueChange }),
      h(Accordion.Root, { onValueChange }, () =>
        h(Accordion.Item, { value: 'z', disabled: true, 'data-testid': 'item-z' }, () =>
          h(Accordion.Header, null, () => h(Accordion.Trigger, { 'data-testid': 'trigger-z' })),
        ),
      ),
      h(Accordion.Root, { onValueChange }, () =>
        h(Accordion.Item, { value: 'q' }, () =>
          h(Accordion.Header, null, () =>
            h(Accordion.Trigger, { disabled: true, 'data-testid': 'trigger-q' }),
          ),
        ),
      ),
    ])
    await settle()
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'item-z').hasAttribute('data-disabled')).toBe(true)
    for (const id of ['trigger-a', 'trigger-z', 'trigger-q']) {
      expect(byId(container, id).hasAttribute('data-disabled')).toBe(true)
      await press(byId(container, id))
    }
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps a closed panel mounted and hidden, or findable, and writes its size variables', async () => {
    const container = mount(() => [
      h(Accordion.Root, { keepMounted: true }, () => item('k')),
      h(Accordion.Root, { hiddenUntilFound: true }, () => item('f')),
      h(Accordion.Root, { defaultValue: ['o'] }, () => item('o')),
    ])
    await settle()
    const kept = byId(container, 'panel-k')
    expect(kept.hasAttribute('hidden')).toBe(true)
    expect(kept.hasAttribute('data-hidden')).toBe(true)
    expect(byId(container, 'panel-f').getAttribute('hidden')).toBe('until-found')
    const open = byId(container, 'panel-o')
    expect(open.getAttribute('role')).toBe('region')
    expect(open.hasAttribute('hidden')).toBe(false)
    expect(open.style.getPropertyValue(AccordionPanelCssVars.accordionPanelHeight)).not.toBe(
      undefined,
    )
    expect(open.hasAttribute('data-open')).toBe(true)
  })

  it('renders a non-native trigger and the author render as an element and a function', async () => {
    const container = mount(() =>
      h(Accordion.Root, null, () =>
        h(Accordion.Item, { value: 'a' }, () => [
          h(Accordion.Header, {
            'data-testid': 'header',
            render: (props: Record<string, unknown>, state: { open: boolean }) =>
              h('section', { ...props, 'data-open-state': String(state.open) }),
          }),
          h(Accordion.Trigger, {
            nativeButton: false,
            render: h('span'),
            'data-testid': 'trigger',
          }),
          h(Accordion.Panel, { 'data-testid': 'panel' }),
        ]),
      ),
    )
    await settle()
    expect(byId(container, 'header').tagName).toBe('SECTION')
    expect(byId(container, 'header').getAttribute('data-open-state')).toBe('false')
    const trigger = byId(container, 'trigger')
    expect(trigger.tagName).toBe('SPAN')
    await press(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('takes class, style and className and style as functions of the state', async () => {
    const container = mount(() =>
      h(Accordion.Root, { defaultValue: ['a'], class: 'root', 'data-testid': 'root' }, () =>
        h(Accordion.Item, { value: 'a' }, () => [
          h(Accordion.Header, null, () =>
            h(Accordion.Trigger, {
              'data-testid': 'trigger',
              className: (state: { open: boolean }) => (state.open ? 'on' : 'off'),
            }),
          ),
          h(Accordion.Panel, {
            'data-testid': 'panel',
            style: (state: { open: boolean }) => ({ opacity: state.open ? 0.5 : 1 }),
          }),
        ]),
      ),
    )
    await settle()
    expect(byId(container, 'root').className).toBe('root')
    expect(byId(container, 'trigger').className).toBe('on')
    expect(byId(container, 'panel').style.opacity).toBe('0.5')
  })

  it('exposes the root and item as $el and the trigger and panel as rootRef', async () => {
    const root = ref<{ $el: HTMLElement } | null>(null)
    const itemRef = ref<{ $el: HTMLElement } | null>(null)
    const trigger = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const panel = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const container = mount(() =>
      h(Accordion.Root, { ref: root, defaultValue: ['a'], 'data-testid': 'root' }, () =>
        h(Accordion.Item, { ref: itemRef, value: 'a', 'data-testid': 'item' }, () => [
          h(Accordion.Header, null, () =>
            h(Accordion.Trigger, { ref: trigger, 'data-testid': 'trigger' }),
          ),
          h(Accordion.Panel, { ref: panel, 'data-testid': 'panel' }),
        ]),
      ),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
    expect(itemRef.value!.$el).toBe(byId(container, 'item'))
    expect(trigger.value!.rootRef.current).toBe(byId(container, 'trigger'))
    expect(panel.value!.rootRef.current).toBe(byId(container, 'panel'))
  })

  it('accepts orientation and loopFocus without arrow key navigation', async () => {
    const container = mount(() => accordion({ orientation: 'horizontal', loopFocus: false }))
    await settle()
    const trigger = byId(container, 'trigger-a')
    trigger.focus()
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(document.activeElement).toBe(trigger)
  })

  it('reads the root and the item through the context hooks, and throws outside them', async () => {
    const seen: unknown[] = []
    const Reader = {
      setup() {
        const root = useAccordionRootContext()
        const itemContext = useAccordionItemContext()
        return () => {
          seen.push([root.value, root.disabled, itemContext.open, itemContext.state.index])
          return null
        }
      },
    }
    mount(() =>
      h(Accordion.Root, { defaultValue: ['a'], disabled: true }, () =>
        h(Accordion.Item, { value: 'a' }, () => h(Reader)),
      ),
    )
    await settle()
    expect(seen.at(-1)).toEqual([['a'], true, true, 0])

    for (const log of logs) {
      ;(log as unknown as { mockImplementation(fn: () => void): unknown }).mockImplementation(
        () => {},
      )
    }
    const errors: string[] = []
    for (const tree of [
      () => h(Accordion.Item, { value: 'a' }),
      () => h(Accordion.Root, null, () => h(Accordion.Trigger)),
    ]) {
      const app = createApp({ render: tree })
      app.config.errorHandler = (caught) => void errors.push(String(caught))
      app.mount(document.createElement('div'))
      app.unmount()
    }
    expect(errors[0]).toContain('AccordionRootContext is missing')
    expect(errors[1]).toMatch(/(Collapsible|AccordionItem)(Root)?Context is missing/)
    for (const log of logs) log.mock.calls.length = 0
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-expanded="true"')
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
    expect(byId(container, 'trigger-b').getAttribute('aria-expanded')).toBe('true')
    expect(byId(container, 'panel-b').getAttribute('aria-labelledby')).toBe(
      byId(container, 'trigger-b').id,
    )
  })
})
