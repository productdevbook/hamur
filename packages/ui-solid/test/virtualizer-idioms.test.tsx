import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Virtualizer } from '../src/virtualizer'
import type { VirtualizerActions, VirtualizerItemProps } from '../src/virtualizer'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 200))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!

/** jsdom has no layout: the scroller gets the size its CSS gives it in a browser. */
const SIZES: Record<string, { clientHeight?: number; clientWidth?: number }> = {
  virt: { clientHeight: 300, clientWidth: 300 },
}
beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
  if (isBrowser) {
    return
  }
  for (const property of ['clientHeight', 'clientWidth'] as const) {
    const original = Object.getOwnPropertyDescriptor(Element.prototype, property)!.get!
    vi.spyOn(Element.prototype, property, 'get').mockImplementation(function size(this: Element) {
      return SIZES[this.getAttribute('data-testid') ?? '']?.[property] ?? original.call(this)
    })
  }
})
afterEach(() => {
  vi.restoreAllMocks()
})

const ITEMS = Array.from({ length: 100 }, (_, index) => `Item ${index}`)
const FRAME = { height: '300px', width: '300px' }
const rows = (container: Element) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-row]'))
const indexes = (container: Element) => rows(container).map((row) => Number(row.dataset.row))

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const read = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props
function list(rootProps: Props = {}) {
  return (
    <Virtualizer
      data-testid="virt"
      style={FRAME}
      items={ITEMS}
      itemHeight={30}
      {...read(rootProps)}
    >
      {(item: string, index: number, props: VirtualizerItemProps) => (
        <div data-row={index} data-testid={`row-${index}`} {...props}>
          {item}
        </div>
      )}
    </Virtualizer>
  )
}
const scrollTo = async (element: HTMLElement, top: number) => {
  element.scrollTop = top
  element.dispatchEvent(new Event('scroll'))
  await settle()
}

describe('Virtualizer idioms', () => {
  it('renders the root, the spacer, the window and only the rows near the scroll position', async () => {
    const { container } = render(() => list())
    await settle()
    const root = q(container, 'virt')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.style.getPropertyValue('--total-size')).toBe('3000px')
    expect(root.style.overflow).toBe('auto')
    const [spacer, win] = Array.from(root.children) as HTMLElement[]
    expect(spacer.getAttribute('role')).toBe('presentation')
    expect(spacer.style.height).toBe('3000px')
    expect(win.getAttribute('role')).toBe('presentation')
    const mounted = indexes(container)
    expect(mounted.length).toBeGreaterThan(5)
    expect(mounted.length).toBeLessThan(100)
    expect(mounted[0]).toBe(0)
    const row = q(container, 'row-0')
    expect(row.parentElement!.getAttribute('role')).toBe('presentation')
    expect(row.parentElement!.getAttribute('data-index')).toBe('0')
    expect(row.getAttribute('aria-posinset')).toBe('1')
    expect(row.getAttribute('aria-setsize')).toBe('100')
    expect(row.getAttribute('data-index')).toBe('0')
    expect(row.textContent).toBe('Item 0')
  })

  it('moves the window with the scroll position', async () => {
    const { container } = render(() => list())
    await settle()
    const root = q(container, 'virt')
    await scrollTo(root, 1500)
    const mounted = indexes(container)
    expect(mounted).not.toContain(0)
    expect(mounted.some((index) => index >= 50)).toBe(true)
    expect(Math.min(...mounted)).toBeGreaterThan(30)
    expect(mounted.length).toBeLessThan(60)
  })

  it('takes the items and the layout from the props and follows them', async () => {
    const [items, setItems] = createSignal<string[]>(['a', 'b'])
    const { container } = render(() => list(() => ({ items: items() })))
    await settle()
    expect(indexes(container)).toEqual([0, 1])
    expect(q(container, 'row-1').getAttribute('aria-setsize')).toBe('2')
    setItems(['a', 'b', 'c', 'd'])
    await settle()
    expect(indexes(container)).toEqual([0, 1, 2, 3])
    expect(q(container, 'row-3').textContent).toBe('d')
    expect(q(container, 'virt').style.getPropertyValue('--total-size')).toBe('120px')
    setItems([])
    await settle()
    expect(q(container, 'virt').hasAttribute('data-empty')).toBe(true)
    expect(indexes(container)).toEqual([])
  })

  it('renders every row in flow with enabled false', async () => {
    const { container } = render(() => list({ enabled: false }))
    await settle()
    expect(indexes(container).length).toBe(100)
    expect(q(container, 'virt').style.overflow).toBe('')
  })

  it('gives actionsRef the actions as an object and as a function, and clears it on unmount', async () => {
    const actionsRef: { current: VirtualizerActions | null } = { current: null }
    const first = render(() => list({ actionsRef }))
    await settle()
    const actions = actionsRef.current!
    expect(Object.keys(actions)).toHaveLength(5)
    expect(Object.keys(actions)).toEqual(
      expect.arrayContaining([
        'getIndexAtOffset',
        'getItemMetrics',
        'getSnapshot',
        'remeasure',
        'scrollToIndex',
      ]),
    )
    expect(actions.getItemMetrics(3)).toMatchObject({ offset: 90, size: 30 })
    expect(actions.getIndexAtOffset(95)).toBe(3)
    expect(actions.getItemMetrics(1000)).toBe(null)
    actions.scrollToIndex(60)
    await settle()
    expect(indexes(first.container)).toContain(60)
    first.unmount()
    expect(actionsRef.current).toBe(null)
    const calls: unknown[] = []
    const second = render(() => list({ actionsRef: (value: unknown) => calls.push(value) }))
    await settle()
    expect(typeof (calls[0] as VirtualizerActions).scrollToIndex).toBe('function')
    second.unmount()
    expect(calls.at(-1)).toBe(null)
  })

  it('scrolls the active index into view and keeps the indexes in keepMounted mounted', async () => {
    const [active, setActive] = createSignal(0)
    const { container } = render(() => list(() => ({ activeIndex: active(), keepMounted: [90] })))
    await settle()
    expect(indexes(container)).toContain(90)
    expect(q(container, 'row-90').parentElement!.style.position).toBe('absolute')
    setActive(70)
    await settle()
    expect(indexes(container)).toContain(70)
  })

  it('groups the rows and names each group with its header', async () => {
    const groups = [{ items: ['a0', 'a1'] }, { items: ['b0', 'b1', 'b2'] }]
    const { container } = render(() => (
      <Virtualizer
        data-testid="virt"
        style={FRAME}
        items={groups}
        itemHeight={30}
        renderGroupHeader={(group, index, props) => (
          <h3 data-testid={`header-${index}`} {...(props as object)}>
            Group {index} ({group.items.length})
          </h3>
        )}
      >
        {(item: string, index: number, props: VirtualizerItemProps) => (
          <div data-row={index} {...props}>
            {item}
          </div>
        )}
      </Virtualizer>
    ))
    await settle()
    const sections = Array.from(container.querySelectorAll<HTMLElement>('[role="group"]'))
    expect(sections.length).toBe(2)
    const header = q(container, 'header-0')
    expect(header.textContent).toBe('Group 0 (2)')
    expect(header.getAttribute('aria-hidden')).toBe('true')
    expect(sections[0].getAttribute('aria-labelledby')).toBe(header.id)
    expect(sections[0].firstElementChild).toBe(header)
    expect(sections[1].getAttribute('aria-labelledby')).toBe(q(container, 'header-1').id)
    expect(indexes(container)).toEqual([0, 1, 2, 3, 4])
  })

  it('renders the trailing content after the last row once the range reaches it', async () => {
    const { container } = render(() =>
      list({ items: ['a', 'b'], trailing: <span data-testid="trailing">More</span> }),
    )
    await settle()
    const trailing = q(container, 'trailing')
    expect(trailing.textContent).toBe('More')
    expect(trailing.parentElement!.getAttribute('role')).toBe('presentation')
    const many = render(() => list({ trailing: <span data-testid="trailing">More</span> }))
    await settle()
    expect(q(many.container, 'trailing')).toBeNull()
  })

  it('calls onEndReached near the end and onRangeChange with the rendered range', async () => {
    const onEndReached = vi.fn()
    const onRangeChange = vi.fn()
    const { container } = render(() => list({ onEndReached, onRangeChange }))
    await settle()
    expect(onEndReached).not.toHaveBeenCalled()
    await scrollTo(q(container, 'virt'), 2700)
    expect(onEndReached).toHaveBeenCalledTimes(1)
    expect(onRangeChange).toHaveBeenCalled()
    const range = onRangeChange.mock.lastCall![0] as { start: number; end: number }
    expect(range.end).toBe(100)
  })

  it('lays out rows of columns items in the grid layout', async () => {
    const { container } = render(() => list({ layout: 'grid', columns: 3 }))
    await settle()
    const first = q(container, 'row-0').parentElement!
    expect(first.style.display).toBe('grid')
    expect(first.children.length).toBe(3)
    expect(first.getAttribute('data-index')).toBe('0')
    expect(indexes(container).slice(0, 4)).toEqual([0, 1, 2, 3])
  })

  it('lays out horizontally with itemWidth', async () => {
    const { container } = render(() =>
      list({ orientation: 'horizontal', itemHeight: undefined, itemWidth: 60 }),
    )
    await settle()
    const root = q(container, 'virt')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.style.getPropertyValue('--total-size')).toBe('6000px')
  })

  it('renders a tbody with the padding bodies around it in the table layout', async () => {
    const { container } = render(() => (
      <table>
        <Virtualizer
          data-testid="virt"
          items={ITEMS}
          layout="table"
          itemHeight={30}
          scrollElement="window"
        >
          {(item: string, index: number, props: VirtualizerItemProps) => (
            <tr data-row={index} {...props}>
              <td>{item}</td>
            </tr>
          )}
        </Virtualizer>
      </table>
    ))
    await settle()
    const root = q(container, 'virt')
    expect(root.tagName).toBe('TBODY')
    const table = container.querySelector('table')!
    const bodies = Array.from(table.children) as HTMLElement[]
    expect(bodies.length).toBe(3)
    expect(bodies[1]).toBe(root)
    for (const padding of [bodies[0], bodies[2]]) {
      expect(padding.tagName).toBe('TBODY')
      expect(padding.firstElementChild!.getAttribute('aria-hidden')).toBe('true')
    }
    expect(root.firstElementChild!.tagName).toBe('TR')
    expect(root.firstElementChild!.getAttribute('data-index')).toBe('0')
    expect(root.firstElementChild!.getAttribute('aria-rowindex')).toBe('1')
  })

  it('takes the state in class, style and render and gives refs and attributes through', async () => {
    const onClick = vi.fn()
    let element: HTMLElement | undefined
    const { container } = render(() =>
      list({
        className: (state: { empty: boolean; totalSize: number }) =>
          state.empty ? 'empty' : `size-${state.totalSize}`,
        ref: (target: HTMLElement) => (element = target),
        title: 'list',
        onClick,
      }),
    )
    await settle()
    const root = q(container, 'virt')
    expect(root.className).toBe('size-3000')
    expect(element).toBe(root)
    expect(root.getAttribute('title')).toBe('list')
    root.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    const rendered = render(() =>
      list({
        render: (props: Record<string, unknown>, state: { orientation: string }) => (
          <section {...props} data-orientation-state={state.orientation} />
        ),
      }),
    )
    await settle()
    const section = q(rendered.container, 'virt')
    expect(section.tagName).toBe('SECTION')
    expect(section.getAttribute('data-orientation-state')).toBe('vertical')
    expect(indexes(rendered.container).length).toBeGreaterThan(5)
  })

  it('keeps the development warnings: an object item without getItemKey and a width on a vertical list', async () => {
    const messages: string[] = []
    const record = (...args: unknown[]) => messages.push(args.map(String).join(' '))
    vi.spyOn(console, 'warn').mockImplementation(record)
    vi.spyOn(console, 'error').mockImplementation(record)
    render(() => (
      <Virtualizer data-testid="virt" style={FRAME} items={[{ id: 1 }, { id: 2 }]} itemWidth={50}>
        {(item: { id: number }, index: number, props: VirtualizerItemProps) => (
          <div {...props} data-row={index}>
            {item.id}
          </div>
        )}
      </Virtualizer>
    ))
    await settle()
    expect(messages.some((message) => message.includes('getItemKey'))).toBe(true)
    expect(messages.some((message) => message.includes('itemWidth'))).toBe(true)
  })
})
