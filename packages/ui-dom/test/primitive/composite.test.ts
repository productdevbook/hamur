// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const tabIndices = (items: Element[]) => items.map((item) => item.getAttribute('tabindex'))

describe('compositePrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let composite: typeof import('../../src/composite')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    composite = await import('../../src/composite')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(composite.compositePrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    props: Record<string, unknown> = {},
    container?: () => Element | null,
  ) => {
    const part = mount(instance as never, slot, { tag: 'div', props, container })
    unmounts.push(part.unmount)
    return part.element
  }
  const group = (
    options: Record<string, unknown> = {},
    itemProps: Record<string, unknown>[] = [],
  ) => {
    const instance = create(options)
    const root = render(instance, 'root')
    const items = ['a', 'b', 'c'].map((key, index) =>
      render(
        instance,
        'item',
        {
          key,
          guess: composite.guessCompositeIndex(instance, key),
          ...itemProps[index],
        },
        () => root,
      ),
    )
    return { instance, root, items }
  }

  it('puts the tab stop on the guessed default index before the first map, and keeps it after', async () => {
    const { items } = group({ defaultHighlightedIndex: 1 })
    expect(tabIndices(items)).toEqual(['-1', '0', '-1'])
    await flush()
    expect(tabIndices(items)).toEqual(['-1', '0', '-1'])
  })

  it('writes the orientation, aria-disabled and data-disabled, and skips a skipped item', async () => {
    const { root, items } = group({ orientation: 'horizontal' }, [
      { disabled: true, focusableWhenDisabled: false },
    ])
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(items[0].getAttribute('aria-disabled')).toBe('true')
    expect(items[0].hasAttribute('data-disabled')).toBe(true)
    expect(items[0].hasAttribute('data-focusable')).toBe(false)
    expect(items[0].getAttribute('tabindex')).toBe('-1')
    await flush()
    expect(tabIndices(items)).toEqual(['-1', '0', '-1'])
  })

  it('calls onMapChange with the entries before the tab stop moves off a skipped item', async () => {
    const order: string[] = []
    const onMapChange = vi.fn(() => order.push('map'))
    group({ onMapChange, onHighlightedIndexChange: () => order.push('change') }, [
      { disabled: true, focusableWhenDisabled: false, metadata: 'first' },
    ])
    await flush()
    expect(order.indexOf('change')).toBeGreaterThan(order.indexOf('map'))
    expect(order.lastIndexOf('map')).toBeLessThan(order.indexOf('change'))
    const calls = onMapChange.mock.calls as unknown as Map<Element, Record<string, unknown>>[][]
    const map = calls[calls.length - 1][0]
    expect([...map.values()][0]).toEqual({
      index: 0,
      disabled: true,
      focusableWhenDisabled: false,
      metadata: 'first',
    })
  })

  it('moves the tab stop and focus with the arrow keys', async () => {
    const { items } = group({ orientation: 'horizontal' })
    await flush()
    ;(items[0] as HTMLElement).focus()
    items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(tabIndices(items)).toEqual(['-1', '0', '-1'])
    await new Promise(requestAnimationFrame)
    expect(document.activeElement).toBe(items[1])
  })
})
