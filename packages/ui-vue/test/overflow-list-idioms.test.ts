import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OverflowList } from '../src/overflow-list'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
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
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const IDS = ['A', 'B', 'C', 'D', 'E']
const hiddenIds = (container: Element) =>
  IDS.filter((id) => byId(container, `item-${id}`).hasAttribute('hidden'))

const WrappedItem = defineComponent({
  props: { id: { type: String, required: true } },
  setup: (props) => () =>
    h(OverflowList.Item, { value: props.id, 'data-testid': `item-${props.id}` }, () => props.id),
})

const row = (
  rootProps: Record<string, unknown> = {},
  itemProps: Record<string, Record<string, unknown>> = {},
  indicatorProps: Record<string, unknown> = {},
) =>
  h(OverflowList.Root, { 'data-testid': 'root', ...rootProps }, () => [
    ...IDS.map((id) =>
      h(
        OverflowList.Item,
        { key: id, value: id, 'data-testid': `item-${id}`, ...itemProps[id] },
        () => id,
      ),
    ),
    h(OverflowList.Indicator, { 'data-testid': 'indicator', ...indicatorProps }, () => 'more'),
  ])

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

// The cap and priority rows assume jsdom's zero layout; in a browser the neutral suite measures.
describe.skipIf(isBrowser)(
  'OverflowList: the idioms of the OverflowList before the primitive',
  () => {
    it('renders the Root, the Items and the Indicator, hiding the Indicator while nothing is hidden', async () => {
      const container = mount(() => row())
      await settle()
      const root = byId(container, 'root')
      expect(root.tagName).toBe('DIV')
      expect(root.hasAttribute('role')).toBe(false)
      expect(root.getAttribute('data-orientation')).toBe('horizontal')
      expect(root.hasAttribute('data-overflowing')).toBe(false)
      expect(byId(container, 'item-A').tagName).toBe('DIV')
      expect(hiddenIds(container)).toEqual([])
      const indicator = byId(container, 'indicator')
      expect(indicator.hasAttribute('hidden')).toBe(true)
      expect(indicator.getAttribute('data-hidden-count')).toBe('0')
      expect(root.querySelector('script')).toBeNull()
    })

    it('hides the Items past maxVisibleItems from the end, and shows the Indicator with the count', async () => {
      const container = mount(() => row({ maxVisibleItems: 3 }))
      await settle()
      expect(hiddenIds(container)).toEqual(['D', 'E'])
      expect(byId(container, 'root').hasAttribute('data-overflowing')).toBe(true)
      const indicator = byId(container, 'indicator')
      expect(indicator.hasAttribute('hidden')).toBe(false)
      expect(indicator.getAttribute('data-hidden-count')).toBe('2')
    })

    it('keeps a pinned Item, hides the lowest priority first and collapses from the start', async () => {
      const container = mount(() =>
        row(
          { maxVisibleItems: 3, collapseFrom: 'start' },
          { C: { pinned: true }, E: { priority: -1 } },
        ),
      )
      await settle()
      expect(byId(container, 'item-C').hasAttribute('data-pinned')).toBe(true)
      expect(byId(container, 'item-A').hasAttribute('data-pinned')).toBe(false)
      expect(byId(container, 'item-C').hasAttribute('hidden')).toBe(false)
      expect(hiddenIds(container)).toEqual(['A', 'E'])
    })

    it('calls the Indicator slot with the count and the label, and the label takes {count}', async () => {
      const container = mount(() =>
        h(OverflowList.Root, { maxVisibleItems: 2, labels: { indicator: '{count} more' } }, () => [
          ...IDS.map((id) => h(OverflowList.Item, { key: id, value: id }, () => id)),
          h(
            OverflowList.Indicator,
            { 'data-testid': 'indicator' },
            {
              default: (state: { hiddenCount: number; label: string }) =>
                h('button', { 'data-testid': 'trigger' }, `+${state.hiddenCount} (${state.label})`),
            },
          ),
        ]),
      )
      await settle()
      expect(byId(container, 'trigger').textContent).toBe('+3 (3 more)')
    })

    it('shows an alwaysVisible Indicator while nothing is hidden', async () => {
      const container = mount(() => row({}, {}, { alwaysVisible: true }))
      await settle()
      expect(byId(container, 'indicator').hasAttribute('hidden')).toBe(false)
      expect(byId(container, 'indicator').getAttribute('data-hidden-count')).toBe('0')
    })

    it('calls the HiddenItems slot once per hidden Item with its value and index', async () => {
      const container = mount(() =>
        h(OverflowList.Root, { maxVisibleItems: 2 }, () => [
          ...IDS.map((id) => h(OverflowList.Item, { key: id, value: id }, () => id)),
          h(OverflowList.Indicator, null, () =>
            h('ul', { 'data-testid': 'popup' }, [
              h(OverflowList.HiddenItems, null, {
                default: (entry: { value: string; index: number }) =>
                  h('li', { 'data-entry': entry.value }, `${entry.value}:${entry.index}`),
              }),
            ]),
          ),
        ]),
      )
      await settle()
      const entries = () =>
        Array.from(byId(container, 'popup').children).map((element) => element.textContent)
      expect(entries()).toEqual(['C:2', 'D:3', 'E:4'])
      expect(byId(container, 'popup').children).toHaveLength(3)
    })

    it('throws for a part outside a Root', async () => {
      const errors: unknown[] = []
      const container = document.createElement('div')
      document.body.append(container)
      const app = createApp({ render: () => h(OverflowList.Item, { value: 'x' }) })
      app.config.errorHandler = (error) => void errors.push(error)
      app.mount(container)
      cleanups.push(() => (app.unmount(), container.remove()))
      expect(String(errors[0])).toContain('OverflowListRootContext is missing')
      for (const log of logs) log.mockClear()
    })

    it('calls onHiddenItemsChange with the hidden Items in order and the initial reason', async () => {
      const onHiddenItemsChange = vi.fn()
      mount(() => row({ maxVisibleItems: 3, onHiddenItemsChange }))
      await settle()
      expect(onHiddenItemsChange).toHaveBeenCalledTimes(1)
      const [items, details] = onHiddenItemsChange.mock.calls[0]
      expect(items.map((item: { value: string }) => item.value)).toEqual(['D', 'E'])
      expect(details.reason).toBe('initial')
    })

    it('exposes measure through a { current } actionsRef', async () => {
      const actions = { current: null } as { current: null | { measure(): void } }
      mount(() => row({ actionsRef: actions }))
      await settle()
      expect(typeof actions.current!.measure).toBe('function')
      actions.current!.measure()
      await settle()
    })

    it('merges className, an author style and a render function, and keeps a style changed from outside', async () => {
      const tick = ref(0)
      const container = mount(() =>
        h(
          OverflowList.Root,
          {
            'data-testid': 'root',
            className: (state: { overflowing: boolean }) => (state.overflowing ? 'over' : 'fit'),
            style: { width: '200px' },
            maxVisibleItems: 3 + (tick.value % 1),
            render: (props: Record<string, unknown>) => h('ul', props),
          },
          () => [
            ...IDS.map((id) =>
              h(
                OverflowList.Item,
                {
                  key: id,
                  value: id,
                  'data-testid': `item-${id}`,
                  style: { height: '10px' },
                  render: (props: Record<string, unknown>) => h('li', props),
                },
                () => id,
              ),
            ),
            h(OverflowList.Indicator, { 'data-testid': 'indicator' }),
          ],
        ),
      )
      await settle()
      const root = byId(container, 'root')
      expect(root.tagName).toBe('UL')
      expect(root.className).toBe('over')
      expect(root.style.width).toBe('200px')
      expect(byId(container, 'item-A').tagName).toBe('LI')
      expect(byId(container, 'item-A').style.height).toBe('10px')
      root.style.width = '50px'
      byId(container, 'item-A').style.height = '30px'
      tick.value += 1
      await settle()
      expect(root.style.width).toBe('50px')
      expect(byId(container, 'item-A').style.height).toBe('30px')
    })

    it('exposes the elements of the Root and the Items as $el', async () => {
      const root = ref<{ $el: HTMLElement } | null>(null)
      const item = ref<{ $el: HTMLElement } | null>(null)
      const container = mount(() =>
        h(OverflowList.Root, { ref: root, 'data-testid': 'root' }, () => [
          h(OverflowList.Item, { ref: item, value: 'A', 'data-testid': 'item-A' }, () => 'A'),
        ]),
      )
      await settle()
      expect(root.value!.$el).toBe(byId(container, 'root'))
      expect(item.value!.$el).toBe(byId(container, 'item-A'))
    })

    it('renders on the server, with and without the prehydration script, and hydrates without a log', async () => {
      for (const renderBeforeHydration of [false, true]) {
        const render = () =>
          h('div', [
            h(
              OverflowList.Root,
              { 'data-testid': 'root', maxVisibleItems: 3, renderBeforeHydration },
              () => [
                ...IDS.map((id) => h(WrappedItem, { key: id, id })),
                h(OverflowList.Indicator, { 'data-testid': 'indicator' }, () => 'more'),
              ],
            ),
          ])
        const html = await renderToString(createSSRApp({ render }))
        expect(html.includes('<script')).toBe(renderBeforeHydration)
        expect(html.includes('data-overflow-list-item')).toBe(renderBeforeHydration)
        expect(html).toContain('hidden')
        const container = document.createElement('div')
        container.innerHTML = html
        document.body.append(container)
        const app = createSSRApp({ render })
        app.mount(container)
        cleanups.push(() => (app.unmount(), container.remove()))
        await settle()
        expect(hiddenIds(container)).toEqual(['D', 'E'])
        expect(byId(container, 'indicator').hasAttribute('hidden')).toBe(false)
        expect(container.querySelector('[data-overflow-list-item]')).toBeNull()
        expect(container.querySelector('script')).toBeNull()
      }
    })
  },
)
