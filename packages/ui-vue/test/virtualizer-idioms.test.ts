import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Listbox } from '../src/listbox'
import { Virtualizer } from '../src/virtualizer'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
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
  await nextTick()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const flagged = (element: Element, name: string) => element.hasAttribute(name)

const ITEMS = Array.from({ length: 100 }, (_, index) => `Item ${index}`)

const rowItem = ({ item, index, props }: { item: string; index: number; props: any }) =>
  h('div', { ...props, 'data-testid': `item-${index}`, class: 'item' }, item)

const list = (
  props: Record<string, unknown> = {},
  slots: Record<string, (scope: any) => unknown> = {},
) =>
  h(
    Virtualizer,
    {
      'data-testid': 'root',
      items: ITEMS,
      itemHeight: 20,
      style: { height: '200px' },
      ...props,
    },
    { default: rowItem, ...slots } as never,
  )

const rowsOf = (container: Element) => [...container.querySelectorAll('.item')] as HTMLElement[]
const indexesOf = (container: Element) =>
  rowsOf(container).map((row) => Number(row.getAttribute('data-index')))

const render = () => h('div', [list()])

describe('Virtualizer: the idioms of the Virtualizer before the primitive', () => {
  it('renders a div Root with its orientation, total size and a spacer and window around a few rows', async () => {
    const container = mount(() => list())
    await settle()
    await wait(30)
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(flagged(root, 'data-empty')).toBe(false)
    expect(root.style.getPropertyValue('--total-size')).toBe('2000px')
    const [spacer, window] = [...root.children] as HTMLElement[]
    expect(spacer.getAttribute('role')).toBe('presentation')
    expect(window.getAttribute('role')).toBe('presentation')
    const rows = rowsOf(container)
    expect(rows.length).toBeGreaterThan(5)
    expect(rows.length).toBeLessThan(100)
    expect(indexesOf(container)[0]).toBe(0)
    expect(window.contains(rows[0])).toBe(true)
  })

  it('wraps each item in a presentation row with its index and gives the template the aria and the index', async () => {
    const container = mount(() => list())
    await settle()
    const first = byId(container, 'item-0')
    expect(first.parentElement!.getAttribute('role')).toBe('presentation')
    expect(first.parentElement!.getAttribute('data-index')).toBe('0')
    expect(first.getAttribute('data-index')).toBe('0')
    expect(first.getAttribute('aria-posinset')).toBe('1')
    expect(first.getAttribute('aria-setsize')).toBe('100')
    expect(first.textContent).toBe('Item 0')
    expect(byId(container, 'item-3').getAttribute('aria-posinset')).toBe('4')
  })

  it('marks an empty collection and renders no row', async () => {
    const container = mount(() => list({ items: [] }))
    await settle()
    expect(flagged(byId(container, 'root'), 'data-empty')).toBe(true)
    expect(rowsOf(container).length).toBe(0)
  })

  it('renders every row in flow, with no spacer, with enabled false', async () => {
    const container = mount(() => list({ enabled: false }))
    await settle()
    expect(rowsOf(container).length).toBe(100)
    const root = byId(container, 'root')
    expect(root.style.overflow).toBe('')
    expect(root.querySelectorAll(':scope > [role="presentation"]').length).toBe(100)
  })

  it('follows a changed collection', async () => {
    const items = ref(ITEMS.slice(0, 3))
    const container = mount(() => list({ items: items.value }))
    await settle()
    expect(rowsOf(container).length).toBe(3)
    items.value = ['A', 'B', 'C', 'D']
    await settle()
    await wait(30)
    await settle()
    expect(rowsOf(container).map((row) => row.textContent)).toEqual(['A', 'B', 'C', 'D'])
  })

  it('keeps an index in keepMounted and the active item mounted, off-screen', async () => {
    const container = mount(() =>
      list({ keepMounted: [90], activeIndex: { index: 60, scroll: false } }),
    )
    await settle()
    await wait(30)
    await settle()
    expect(indexesOf(container)).toContain(90)
    expect(indexesOf(container)).toContain(60)
    const kept = byId(container, 'item-90').parentElement!
    expect(kept.style.position).toBe('absolute')
  })

  it('renders groups with their headers, the group named by the header id', async () => {
    const groups = [{ items: ['A1', 'A2'] }, { items: ['B1', 'B2', 'B3'] }]
    const container = mount(() =>
      list(
        { items: groups, itemHeight: undefined, estimatedItemHeight: 20 },
        {
          groupHeader: ({ group, groupIndex, props }) =>
            h(
              'h3',
              { ...props, 'data-testid': `header-${groupIndex}` },
              `Group ${groupIndex} (${group.items.length})`,
            ),
        },
      ),
    )
    await settle()
    await wait(30)
    await settle()
    const sections = [...container.querySelectorAll('[role="group"]')] as HTMLElement[]
    expect(sections.length).toBe(2)
    const header = byId(container, 'header-1')
    expect(header.getAttribute('aria-hidden')).toBe('true')
    expect(header.textContent).toBe('Group 1 (3)')
    expect(sections[1].getAttribute('aria-labelledby')).toBe(header.id)
    expect(sections[1].contains(header)).toBe(true)
    expect(rowsOf(container).length).toBe(5)
  })

  it('renders the trailing slot after the last row in a presentation wrapper', async () => {
    const container = mount(() =>
      list(
        { items: ITEMS.slice(0, 3) },
        { trailing: () => h('span', { 'data-testid': 'tail' }, 'Loading') },
      ),
    )
    await settle()
    const tail = byId(container, 'tail')
    expect(tail.parentElement!.getAttribute('role')).toBe('presentation')
    const last = rowsOf(container).at(-1)!
    expect(
      last.parentElement!.compareDocumentPosition(tail.parentElement!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('renders a grid of rows of `columns` items', async () => {
    const container = mount(() => list({ layout: 'grid', columns: 3, items: ITEMS.slice(0, 7) }))
    await settle()
    const rows = [...byId(container, 'root').querySelectorAll('[role="presentation"][data-index]')]
    expect(rows.length).toBe(3)
    expect((rows[0] as HTMLElement).style.display).toBe('grid')
    expect(rows[0].querySelectorAll('.item').length).toBe(3)
    expect(rows[2].querySelectorAll('.item').length).toBe(1)
  })

  it('renders a table layout as a tbody between two padding tbodies, with the rows the template gives', async () => {
    const container = mount(() =>
      h('table', [
        list(
          { layout: 'table', items: ITEMS.slice(0, 5) },
          {
            default: ({ item, index, props }) =>
              h('tr', { ...props, 'data-testid': `item-${index}` }, [h('td', item)]),
          },
        ),
      ]),
    )
    await settle()
    await wait(30)
    await settle()
    const bodies = [...container.querySelectorAll('tbody')] as HTMLElement[]
    expect(bodies.length).toBe(3)
    expect(bodies[1]).toBe(byId(container, 'root'))
    expect(bodies[1].querySelectorAll('tr').length).toBe(5)
    expect(bodies[0].querySelector('tr')!.getAttribute('aria-hidden')).toBe('true')
    expect(bodies[2].querySelector('tr')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'item-2').getAttribute('aria-rowindex')).toBe('3')
  })

  it.skipIf(!isBrowser)(
    'emits endReached for a short list, and rangeChange once laid out',
    async () => {
      const ranges: unknown[] = []
      const ends = vi.fn()
      mount(() =>
        list({
          items: ITEMS.slice(0, 3),
          onRangeChange: (range: unknown) => ranges.push(range),
          onEndReached: ends,
        }),
      )
      await settle()
      await wait(400)
      await settle()
      expect(ranges.length).toBeGreaterThan(0)
      expect(ranges.at(-1)).toMatchObject({ start: 0, end: 3 })
      expect(ends).toHaveBeenCalled()
    },
  )

  it.skipIf(!isBrowser)(
    'calls each handler of a callback listener that v-bind merged over an @ listener',
    async () => {
      const first = vi.fn()
      const second = vi.fn()
      mount(() => list({ items: ITEMS.slice(0, 3), onRangeChange: [first, second] }))
      await settle()
      await wait(400)
      await settle()
      expect(first).toHaveBeenCalledWith({ start: 0, end: 3 })
      expect(second).toHaveBeenCalledWith({ start: 0, end: 3 })
    },
  )

  it('exposes the actions on the component ref, with $el the Root element', async () => {
    const element = ref<any>(null)
    const container = mount(() => list({ ref: element }))
    await settle()
    await wait(30)
    const api = element.value
    expect(api.$el).toBe(byId(container, 'root'))
    for (const name of [
      'scrollToIndex',
      'getItemMetrics',
      'getIndexAtOffset',
      'remeasure',
      'getSnapshot',
    ]) {
      expect(typeof api[name]).toBe('function')
    }
    expect(api.getItemMetrics(2)).toMatchObject({ size: 20, offset: 40 })
    expect(api.getItemMetrics(1000)).toBeNull()
    expect(api.getIndexAtOffset(45)).toBe(2)
    expect(api.getSnapshot()).toHaveProperty('offset')
    api.remeasure()
    api.scrollToIndex(50)
    await settle()
  })

  it('takes class, style and render like any part', async () => {
    const container = mount(() =>
      list({ class: 'a', style: { height: '200px', opacity: '0.5' }, render: h('section') }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('SECTION')
    expect(root.classList.contains('a')).toBe(true)
    expect(root.style.opacity).toBe('0.5')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
  })

  it('renders a horizontal list along its width', async () => {
    const container = mount(() =>
      list({ orientation: 'horizontal', itemHeight: undefined, itemWidth: 50 }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.style.getPropertyValue('--total-size')).toBe('5000px')
  })

  it('windows the items of a Listbox host and numbers them by the host collection', async () => {
    const container = mount(() =>
      h(Listbox.Root, { 'aria-label': 'Items', items: ITEMS }, () =>
        h(Virtualizer, { 'data-testid': 'root', itemHeight: 20, style: { height: '200px' } }, {
          default: ({ item }: { item: string }) =>
            h(Listbox.Item, { value: item, class: 'item' }, () => item),
        } as never),
      ),
    )
    await settle()
    await wait(30)
    await settle()
    const options = [...container.querySelectorAll('[role="option"]')] as HTMLElement[]
    expect(options.length).toBeGreaterThan(5)
    expect(options.length).toBeLessThan(100)
    expect(options[0].textContent).toBe('Item 0')
    expect(options[0].getAttribute('aria-posinset')).toBe('1')
    expect(options[0].getAttribute('aria-setsize')).toBe('100')
  })

  it('warns for object items with no getItemKey, for `items` inside a host, and for a width on a vertical list', async () => {
    const error = vi.mocked(console.error).mockImplementation(() => {})
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    mount(() => [
      list({ items: [{ name: 'a' }], 'data-testid': 'objects' }),
      h(Listbox.Root, { 'aria-label': 'Items', items: ITEMS }, () =>
        h(Virtualizer, { items: ITEMS, itemHeight: 20, style: { height: '200px' } }, {
          default: ({ item }: { item: string }) => h(Listbox.Item, { value: item }, () => item),
        } as never),
      ),
      list({ itemWidth: 40 }),
    ])
    await settle()
    await wait(30)
    const text = [...error.mock.calls, ...warn.mock.calls].flat().map(String).join('\n')
    expect(text).toMatch(/object items without `getItemKey`/)
    expect(text).toMatch(/received `items` inside a component that provides its own collection/)
    expect(text).toMatch(/`itemWidth` or `estimatedItemWidth` with a vertical orientation/)
    error.mockClear()
    warn.mockClear()
  })

  it('renders the first rows on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('data-orientation="vertical"')
    expect(html).toContain('Item 0')
    expect(html).toContain('aria-posinset="1"')
    expect(html).not.toContain('Item 99')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    await wait(30)
    await settle()
    expect(byId(container, 'item-0').textContent).toBe('Item 0')
    expect(rowsOf(container).length).toBeLessThan(100)
  })
})
