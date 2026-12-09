import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createChangeEventDetails } from '@hamur/ui-core'
import { DirectionProvider } from '../src/direction-provider'
import { Tabs, TabsPanelDataAttributes, useTabsListContext, useTabsRootContext } from '../src/tabs'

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
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}

const tabs = (
  rootProps: Record<string, unknown> = {},
  listProps: Record<string, unknown> = {},
  tabProps: Record<string, Record<string, unknown>> = {},
) =>
  h(Tabs.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(Tabs.List, { 'data-testid': 'list', ...listProps }, () => [
      ...['a', 'b', 'c'].map((value) =>
        h(Tabs.Tab, { value, 'data-testid': `tab-${value}`, ...tabProps[value] }, () => value),
      ),
      h(Tabs.Indicator, { 'data-testid': 'indicator' }),
    ]),
    ...['a', 'b', 'c'].map((value) =>
      h(Tabs.Panel, { value, 'data-testid': `panel-${value}` }, () => `Panel ${value}`),
    ),
  ])

const serverTree = () => tabs({ defaultValue: 'b' })

describe('Tabs: the idioms of the Tabs before the primitive', () => {
  it('renders the roles, the links between tabs and panels and the state attributes', async () => {
    const container = mount(() => tabs({ defaultValue: 'b', orientation: 'vertical' }))
    await settle()
    expect(byId(container, 'root').getAttribute('data-orientation')).toBe('vertical')
    const list = byId(container, 'list')
    expect(list.getAttribute('role')).toBe('tablist')
    expect(list.getAttribute('aria-orientation')).toBe('vertical')
    const tab = byId(container, 'tab-b')
    expect(tab.tagName).toBe('BUTTON')
    expect(tab.getAttribute('role')).toBe('tab')
    expect(tab.getAttribute('aria-selected')).toBe('true')
    expect(tab.hasAttribute('data-active')).toBe(true)
    expect(byId(container, 'tab-a').getAttribute('aria-selected')).toBe('false')
    const panel = byId(container, 'panel-b')
    expect(panel.getAttribute('role')).toBe('tabpanel')
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
    expect(tab.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.tabIndex).toBe(0)
    expect(byId(container, 'panel-a')).toBe(null)
    expect(panel.getAttribute('data-index')).toBe('0')
  })

  it('uses the author id on a tab and a panel for the links between them', async () => {
    const container = mount(() =>
      h(Tabs.Root, { defaultValue: 'a' }, () => [
        h(Tabs.List, null, () => h(Tabs.Tab, { value: 'a', id: 'mine', 'data-testid': 'tab' })),
        h(Tabs.Panel, { value: 'a', id: 'panel-mine', 'data-testid': 'panel' }),
      ]),
    )
    await settle()
    expect(byId(container, 'tab').id).toBe('mine')
    expect(byId(container, 'panel').id).toBe('panel-mine')
    expect(byId(container, 'panel').getAttribute('aria-labelledby')).toBe('mine')
  })

  it('selects with a press and reports the value, the reason, the direction and the event', async () => {
    const calls: [string, string, string, Event | undefined][] = []
    const container = mount(() =>
      tabs({
        defaultValue: 'a',
        onValueChange: (value: string, details: any) =>
          calls.push([value, details.reason, details.activationDirection, details.event]),
      }),
    )
    await settle()
    await press(byId(container, 'tab-c'))
    expect(calls).toHaveLength(1)
    expect(calls[0].slice(0, 2)).toEqual(['c', 'none'])
    expect(calls[0][2]).toMatch(/^(none|right)$/)
    expect(calls[0][3]).toBeInstanceOf(Event)
    expect(byId(container, 'tab-c').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'root').getAttribute('data-activation-direction')).toMatch(
      /^(none|right)$/,
    )
    expect(byId(container, 'panel-c')).not.toBe(null)
    await press(byId(container, 'tab-c'))
    expect(calls).toHaveLength(1)
  })

  it('follows a controlled value only, and v-model:value after an uncanceled change', async () => {
    const value = ref('a')
    const model = vi.fn()
    const container = mount(() => tabs({ value: value.value, 'onUpdate:value': model }))
    await settle()
    await press(byId(container, 'tab-b'))
    expect(model).toHaveBeenCalledWith('b')
    expect(byId(container, 'tab-a').getAttribute('aria-selected')).toBe('true')
    value.value = 'b'
    await settle()
    expect(byId(container, 'tab-b').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'root').hasAttribute('data-activation-direction')).toBe(true)
  })

  it('keeps the value when a change is canceled', async () => {
    const container = mount(() =>
      tabs({ defaultValue: 'a', onValueChange: (_: string, details: any) => details.cancel() }),
    )
    await settle()
    await press(byId(container, 'tab-b'))
    expect(byId(container, 'tab-a').getAttribute('aria-selected')).toBe('true')
  })

  it('selects the first enabled tab with reason initial, and falls back from a disabled one', async () => {
    const calls: [unknown, string][] = []
    const onValueChange = (value: unknown, details: any) => calls.push([value, details.reason])
    const container = mount(() => tabs({ onValueChange }, {}, { a: { disabled: true } }))
    await settle()
    expect(byId(container, 'tab-b').getAttribute('aria-selected')).toBe('true')
    expect(calls).toEqual([['b', 'initial']])
    expect(byId(container, 'tab-a').hasAttribute('data-disabled')).toBe(true)
    await press(byId(container, 'tab-a'))
    expect(calls).toHaveLength(1)
  })

  it('moves with the arrow keys, Home and End, wraps, and activates on focus when asked', async () => {
    const container = mount(() => tabs({ defaultValue: 'a' }, { activateOnFocus: true }))
    await settle()
    const a = byId(container, 'tab-a')
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'tab-b'))
    expect(byId(container, 'tab-b').getAttribute('aria-selected')).toBe('true')
    await key(byId(container, 'tab-b'), 'End')
    expect(document.activeElement).toBe(byId(container, 'tab-c'))
    await key(byId(container, 'tab-c'), 'ArrowRight')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'tab-c'))
    await key(byId(container, 'tab-c'), 'Home')
    expect(document.activeElement).toBe(a)
  })

  it('does not activate on focus by default, and a single tab stop follows focus', async () => {
    const container = mount(() => tabs({ defaultValue: 'a' }))
    await settle()
    const tabsOf = ['a', 'b', 'c'].map((value) => byId(container, `tab-${value}`))
    expect(tabsOf.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    tabsOf[0].focus()
    await key(tabsOf[0], 'ArrowRight')
    expect(tabsOf[1].getAttribute('aria-selected')).toBe('false')
    expect(tabsOf.map((tab) => tab.tabIndex)).toEqual([-1, 0, -1])
    await press(tabsOf[1])
    expect(tabsOf[1].getAttribute('aria-selected')).toBe('true')
  })

  it('stops at the ends without loopFocus, and uses the vertical keys when vertical', async () => {
    const container = mount(() =>
      tabs({ defaultValue: 'a', orientation: 'vertical' }, { loopFocus: false }),
    )
    await settle()
    const a = byId(container, 'tab-a')
    a.focus()
    await key(a, 'ArrowUp')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'tab-b'))
  })

  it('reverses the horizontal arrows under an rtl DirectionProvider', async () => {
    const container = mount(() =>
      h(DirectionProvider, { direction: 'rtl' }, () => tabs({ defaultValue: 'a' })),
    )
    await settle()
    const a = byId(container, 'tab-a')
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'tab-b'))
  })

  it('keeps a panel mounted with keepMounted, hidden and inert', async () => {
    const container = mount(() =>
      h(Tabs.Root, { defaultValue: 'a' }, () => [
        h(Tabs.List, null, () => h(Tabs.Tab, { value: 'a' })),
        h(Tabs.Panel, { value: 'a', 'data-testid': 'on' }),
        h(Tabs.Panel, { value: 'b', keepMounted: true, 'data-testid': 'kept' }),
        h(Tabs.Panel, { value: 'c', 'data-testid': 'off' }),
      ]),
    )
    await settle()
    const kept = byId(container, 'kept')
    expect(kept.hasAttribute('hidden')).toBe(true)
    expect(kept.hasAttribute('data-hidden')).toBe(true)
    expect(kept.hasAttribute('inert')).toBe(true)
    expect(kept.tabIndex).toBe(-1)
    expect(byId(container, 'off')).toBe(null)
    expect(byId(container, 'on').hasAttribute('inert')).toBe(false)
    expect(TabsPanelDataAttributes.hidden).toBe('data-hidden')
  })

  it('renders the indicator over the active tab, and not without a value', async () => {
    const container = mount(() => tabs({ defaultValue: 'a' }))
    const none = mount(() => tabs({ value: null }))
    await settle()
    const indicator = byId(container, 'indicator')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.style.getPropertyValue('--active-tab-width')).not.toBe('')
    expect(byId(none, 'indicator')).toBe(null)
  })

  it('takes class, style, render and refs like any part', async () => {
    const root = ref<{ $el: HTMLElement } | null>(null)
    const list = ref<{ $el: HTMLElement } | null>(null)
    const tab = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const panel = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(Tabs.Root, { ref: root, defaultValue: 'a', class: 'root', 'data-testid': 'root' }, () => [
        h(Tabs.List, { ref: list, 'data-testid': 'list' }, () =>
          h(Tabs.Tab, {
            ref: tab,
            value: 'a',
            'data-testid': 'tab',
            className: (state: { active: boolean }) => (state.active ? 'on' : 'off'),
            style: { opacity: '0.5' },
          }),
        ),
        h(Tabs.Panel, {
          ref: panel,
          value: 'a',
          'data-testid': 'panel',
          render: (props: Record<string, unknown>, state: { hidden: boolean }) =>
            h('section', { ...props, 'data-hidden-state': String(state.hidden) }),
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'root').className).toBe('root')
    expect(root.value!.$el).toBe(byId(container, 'root'))
    expect(list.value!.$el).toBe(byId(container, 'list'))
    expect(tab.value!.rootRef.current).toBe(byId(container, 'tab'))
    expect(byId(container, 'tab').className).toBe('on')
    expect(byId(container, 'tab').style.opacity).toBe('0.5')
    expect(panel.value!.$el).toBe(byId(container, 'panel'))
    expect(byId(container, 'panel').tagName).toBe('SECTION')
    expect(byId(container, 'panel').getAttribute('data-hidden-state')).toBe('false')
  })

  it('changes the value through the context with the details it is given, and honors a cancel', async () => {
    const calls: [unknown, string, boolean][] = []
    let root!: ReturnType<typeof useTabsRootContext>
    const Reader = {
      setup() {
        root = useTabsRootContext()
        return () => null
      },
    }
    const canceling = ref(false)
    const container = mount(() =>
      h(
        Tabs.Root,
        {
          defaultValue: 'a',
          onValueChange: (value: unknown, details: any) => {
            calls.push([value, details.reason, details.isCanceled])
            if (canceling.value) details.cancel()
          },
        },
        () => [
          h(Tabs.List, null, () => [
            h(Tabs.Tab, { value: 'a', 'data-testid': 'tab-a' }),
            h(Tabs.Tab, { value: 'b', 'data-testid': 'tab-b' }),
          ]),
          h(Reader),
        ],
      ),
    )
    await settle()
    const details = createChangeEventDetails('missing', undefined, undefined, {
      activationDirection: 'none',
    }) as never
    root.onValueChange('b', details)
    await settle()
    expect(calls).toEqual([['b', 'missing', false]])
    expect(byId(container, 'tab-b').getAttribute('aria-selected')).toBe('true')

    canceling.value = true
    const canceled = createChangeEventDetails('none', undefined, undefined, {
      activationDirection: 'none',
    }) as { isCanceled: boolean }
    root.onValueChange('a', canceled as never)
    await settle()
    expect(canceled.isCanceled).toBe(true)
    expect(byId(container, 'tab-b').getAttribute('aria-selected')).toBe('true')
  })

  it('reads the root and list through the context hooks, and throws outside them', async () => {
    const seen: unknown[] = []
    const Reader = {
      setup() {
        const root = useTabsRootContext()
        const list = useTabsListContext()
        return () => {
          seen.push([root.value, root.orientation, list.activateOnFocus])
          return null
        }
      },
    }
    mount(() =>
      h(Tabs.Root, { defaultValue: 'x', orientation: 'vertical' }, () =>
        h(Tabs.List, { activateOnFocus: true }, () => h(Reader)),
      ),
    )
    await settle()
    expect(seen.at(-1)).toEqual(['x', 'vertical', true])

    for (const log of logs) {
      ;(log as unknown as { mockImplementation(fn: () => void): unknown }).mockImplementation(
        () => {},
      )
    }
    const errors: string[] = []
    for (const tree of [
      () => h(Tabs.Tab, { value: 'a' }),
      () => h(Tabs.Root, null, () => h(Tabs.Tab, { value: 'a' })),
    ]) {
      const app = createApp({ render: tree })
      app.config.errorHandler = (caught) => void errors.push(String(caught))
      app.mount(document.createElement('div'))
      app.unmount()
    }
    expect(errors[0]).toContain('TabsRootContext is missing')
    expect(errors[1]).toContain('TabsListContext is missing')
    for (const log of logs) log.mock.calls.length = 0
  })

  it('renders on the server, with the indicator script first, and hydrates with no warning', async () => {
    const withScript = () =>
      h(Tabs.Root, { defaultValue: 'a' }, () =>
        h(Tabs.List, null, () => [
          h(Tabs.Tab, { value: 'a', 'data-testid': 'tab-a' }),
          h(Tabs.Indicator, { renderBeforeHydration: true }),
        ]),
      )
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('role="tablist"')
    expect(html).toContain('aria-selected="true"')
    expect(await renderToString(createSSRApp({ render: withScript }))).toContain('<script')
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
    expect(byId(container, 'tab-b').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'tab-b').tabIndex).toBe(0)
  })
})
