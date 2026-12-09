import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Composite } from '../src/composite/index'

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

const quiet = () => {
  for (const log of logs)
    (log as { mockImplementation(fn: () => void): void }).mockImplementation(() => {})
}
const clearLogs = () => {
  for (const log of logs) (log as { mockClear(): void }).mockClear()
}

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
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const tabIndexes = (container: Element, ids: string[]) =>
  ids.map((id) => byId(container, id).getAttribute('tabindex'))

const composite = (
  rootProps: Record<string, unknown> = {},
  itemProps: Record<string, Record<string, unknown>> = {},
  count = 3,
) =>
  h(Composite.Root, { 'data-testid': 'root', ...rootProps }, () =>
    Array.from({ length: count }, (_, index) =>
      h(
        Composite.Item,
        { 'data-testid': `item-${index}`, ...itemProps[String(index)] },
        () => `Item ${index}`,
      ),
    ),
  )
const ids = ['item-0', 'item-1', 'item-2']
const serverComposite = () => composite({ defaultHighlightedIndex: 1 })

describe('Composite: the idioms of the Composite before the primitive', () => {
  it('renders the Root with its orientation and the first Item as the tab stop', async () => {
    const container = mount(() => composite())
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('both')
    expect(byId(container, 'item-0').tagName).toBe('DIV')
    expect(byId(container, 'item-0').getAttribute('data-orientation')).toBe('both')
    expect(tabIndexes(container, ids)).toEqual(['0', '-1', '-1'])
  })

  it('moves focus and the tab stop with the arrow keys and loops by default', async () => {
    const container = mount(() => composite({ orientation: 'horizontal' }))
    await settle()
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-1'))
    expect(tabIndexes(container, ids)).toEqual(['-1', '0', '-1'])
    await key(byId(container, 'item-1'), 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'item-1'))
    await key(byId(container, 'item-1'), 'ArrowRight')
    await key(byId(container, 'item-2'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-0'))
    await key(byId(container, 'item-0'), 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'item-2'))
  })

  it('stops at the ends with loopFocus false and reports onLoop when it wraps', async () => {
    const container = mount(() => composite({ loopFocus: false }))
    await settle()
    byId(container, 'item-2').focus()
    await settle()
    await key(byId(container, 'item-2'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-2'))

    const onLoop = vi.fn((_event: KeyboardEvent, _prev: number, next: number) => next)
    const looped = mount(() => composite({ onLoop }))
    await settle()
    byId(looped, 'item-0').focus()
    await key(byId(looped, 'item-0'), 'ArrowLeft')
    expect(onLoop).toHaveBeenCalledTimes(1)
    expect(onLoop.mock.calls[0].slice(1)).toEqual([0, 2])
    expect(document.activeElement).toBe(byId(looped, 'item-2'))
  })

  it('moves to the first and last Item with Home and End when enabled', async () => {
    const container = mount(() => composite({ enableHomeAndEndKeys: true }))
    await settle()
    byId(container, 'item-1').focus()
    await settle()
    await key(byId(container, 'item-1'), 'End')
    expect(document.activeElement).toBe(byId(container, 'item-2'))
    await key(byId(container, 'item-2'), 'Home')
    expect(document.activeElement).toBe(byId(container, 'item-0'))

    const off = mount(() => composite())
    await settle()
    byId(off, 'item-0').focus()
    await key(byId(off, 'item-0'), 'End')
    expect(document.activeElement).toBe(byId(off, 'item-0'))
  })

  it('reports the highlighted index with its reason, then update:highlightedIndex', async () => {
    const calls: [number, string][] = []
    const model = vi.fn()
    const container = mount(() =>
      composite({
        onHighlightedIndexChange: (index: number, details: any) =>
          calls.push([index, details.reason]),
        'onUpdate:highlightedIndex': model,
      }),
    )
    await settle()
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'ArrowRight')
    expect(calls).toEqual([[1, 'keyboard']])
    expect(model.mock.calls).toEqual([[1]])
  })

  it('keeps a controlled highlightedIndex until the parent changes it, and a canceled one does not move', async () => {
    const highlighted = ref(2)
    const model = vi.fn()
    const container = mount(() =>
      composite({ highlightedIndex: highlighted.value, 'onUpdate:highlightedIndex': model }),
    )
    await settle()
    expect(tabIndexes(container, ids)).toEqual(['-1', '-1', '0'])
    byId(container, 'item-2').focus()
    await key(byId(container, 'item-2'), 'ArrowLeft')
    expect(model.mock.calls).toEqual([[1]])
    expect(tabIndexes(container, ids)).toEqual(['-1', '-1', '0'])
    highlighted.value = 1
    await settle()
    expect(tabIndexes(container, ids)).toEqual(['-1', '0', '-1'])

    const canceled = vi.fn()
    const second = mount(() =>
      composite({
        onHighlightedIndexChange: (_index: number, details: any) => details.cancel(),
        'onUpdate:highlightedIndex': canceled,
      }),
    )
    await settle()
    byId(second, 'item-0').focus()
    await key(byId(second, 'item-0'), 'ArrowRight')
    expect(canceled).not.toHaveBeenCalled()
    expect(tabIndexes(second, ids)).toEqual(['0', '-1', '-1'])
  })

  it('starts the tab stop at defaultHighlightedIndex', async () => {
    const container = mount(() => composite({ defaultHighlightedIndex: 1 }))
    await settle()
    expect(tabIndexes(container, ids)).toEqual(['-1', '0', '-1'])
  })

  it('marks a disabled Item and skips it with focusableWhenDisabled false', async () => {
    const container = mount(() =>
      composite({}, { '1': { disabled: true, focusableWhenDisabled: false } }),
    )
    await settle()
    const skipped = byId(container, 'item-1')
    expect(skipped.getAttribute('aria-disabled')).toBe('true')
    expect(skipped.hasAttribute('data-disabled')).toBe(true)
    expect(skipped.hasAttribute('data-focusable')).toBe(false)
    expect(byId(container, 'item-0').hasAttribute('data-focusable')).toBe(true)
    expect(skipped.getAttribute('tabindex')).toBe('-1')
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-2'))
  })

  it('keeps a disabled Item that stays focusable in the arrow keys', async () => {
    const container = mount(() => composite({}, { '1': { disabled: true } }))
    await settle()
    expect(byId(container, 'item-1').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'item-1').hasAttribute('data-focusable')).toBe(true)
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-1'))
  })

  it('skips the indices of disabledIndices', async () => {
    const container = mount(() => composite({ disabledIndices: [1] }))
    await settle()
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-2'))
  })

  it('moves to the Item whose label starts with the typed text when typeahead is on', async () => {
    const container = mount(() =>
      composite(
        { typeahead: true },
        { '0': { label: 'apple' }, '1': { label: 'banana' }, '2': { label: 'cherry' } },
      ),
    )
    await settle()
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'c')
    expect(document.activeElement).toBe(byId(container, 'item-2'))
  })

  it('moves by rows and columns in a grid', async () => {
    const container = mount(() => composite({ cols: 2 }, {}, 4))
    await settle()
    byId(container, 'item-0').focus()
    await key(byId(container, 'item-0'), 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'item-2'))
    await key(byId(container, 'item-2'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'item-3'))
  })

  it('reports the items with their metadata in mapChange', async () => {
    const maps: Map<Element, any>[] = []
    const container = mount(() =>
      composite(
        { onMapChange: (map: Map<Element, any>) => maps.push(map) },
        { '1': { metadata: { id: 'b' } } },
      ),
    )
    await settle()
    const map = maps[maps.length - 1]
    expect([...map.keys()]).toEqual(ids.map((id) => byId(container, id)))
    expect(map.get(byId(container, 'item-1')).metadata).toEqual({ id: 'b' })
    expect(map.get(byId(container, 'item-1')).index).toBe(1)
  })

  it('replaces an author tabindex with the roving one', async () => {
    const container = mount(() => composite({}, { '1': { tabindex: '5' } }))
    await settle()
    expect(tabIndexes(container, ids)).toEqual(['0', '-1', '-1'])
  })

  it('makes the tab stop follow focus that enters an Item', async () => {
    const container = mount(() => composite())
    await settle()
    byId(container, 'item-2').focus()
    await settle()
    expect(tabIndexes(container, ids)).toEqual(['-1', '-1', '0'])
  })

  it('passes the state to the className, style and render functions', async () => {
    const container = mount(() =>
      composite(
        {
          orientation: 'vertical',
          className: (state: any) => `root-${state.orientation}`,
          render: (props: any, state: any) =>
            h('section', { ...props, 'data-state': state.orientation }),
        },
        {
          '0': {
            disabled: true,
            className: (state: any) =>
              `item-${state.disabled}-${state.focusable}-${state.orientation}`,
            style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
          },
        },
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('SECTION')
    expect(root.className).toBe('root-vertical')
    expect(root.getAttribute('data-state')).toBe('vertical')
    expect(byId(container, 'item-0').className).toBe('item-true-true-vertical')
    expect(byId(container, 'item-0').style.opacity).toBe('0.5')
  })

  it('exposes the Root element as $el', async () => {
    const instance = ref<{ $el: Element } | null>(null)
    const container = mount(() => composite({ ref: instance }))
    await settle()
    expect(instance.value!.$el).toBe(byId(container, 'root'))
  })

  it('throws for an Item outside a Root', () => {
    quiet()
    const container = document.createElement('div')
    const app = createApp({ render: () => h(Composite.Item) })
    expect(() => app.mount(container)).toThrow(/CompositeRootContext is missing/)
    clearLogs()
  })

  it('renders the tab stop on the server and hydrates with no mismatch', async () => {
    const render = serverComposite
    const html = await renderToString(createSSRApp({ render }))
    const container = document.createElement('div')
    container.innerHTML = html
    expect(tabIndexes(container, ids)).toEqual(['-1', '0', '-1'])
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(tabIndexes(container, ids)).toEqual(['-1', '0', '-1'])
  })
})
