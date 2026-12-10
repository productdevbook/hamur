// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadOverflowList() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/overflow-list')
  return { ...k, kernel, ...module }
}

const hidden = (elements: Element[]) => elements.map((element) => element.hasAttribute('hidden'))

describe('overflowListPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadOverflowList>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadOverflowList()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.overflowListPrimitive, { host: s.testHost.host(), options })
  const items = (instance: ReturnType<typeof create>, count: number, pinned = -1) =>
    Array.from({ length: count }, (_, index) => {
      const item = mount(instance, 'item', {
        tag: 'div',
        props: { key: {}, value: String(index), pinned: index === pinned, priority: 0 },
      })
      unmounts.push(item.unmount)
      return item.element
    })

  it('hides the Items past maxVisibleItems by render order before the Root is bound', () => {
    const instance = create({ maxVisibleItems: 2 })
    const row = items(instance, 4)
    const indicator = mount(instance, 'indicator', { tag: 'div' })
    unmounts.push(indicator.unmount)

    expect(hidden(row)).toEqual([false, false, true, true])
    expect(indicator.element.hasAttribute('hidden')).toBe(false)
    expect(indicator.element.getAttribute('data-hidden-count')).toBe('2')
    expect(
      s.getOverflowListHiddenItems(instance.state as never, instance.options as never),
    ).toEqual([
      { value: '2', index: 2 },
      { value: '3', index: 3 },
    ])
  })

  it('keeps a pinned Item visible past the cap, counting it in maxVisibleItems', () => {
    const instance = create({ maxVisibleItems: 1, collapseFrom: 'start' })
    const row = items(instance, 3, 0)

    expect(hidden(row)).toEqual([false, true, true])
  })

  it('writes the prehydration markers only with renderBeforeHydration, until hydration', () => {
    const instance = create({ renderBeforeHydration: true })
    const [item] = items(instance, 1)
    const indicator = mount(instance, 'indicator', { tag: 'div', props: { alwaysVisible: true } })
    unmounts.push(indicator.unmount)

    expect(item.getAttribute('data-overflow-list-item')).toBe('0')
    expect(indicator.element.getAttribute('data-overflow-list-indicator')).toBe('always')
    instance.hydrated()
    expect(item.hasAttribute('data-overflow-list-item')).toBe(false)
    expect(indicator.element.hasAttribute('data-overflow-list-indicator')).toBe(false)
  })

  it("updates the Indicator's label when labels changes", () => {
    const instance = create({ maxVisibleItems: 1, labels: { indicator: '{count} more' } })
    items(instance, 3)
    const labels: string[] = []
    const stop = instance.part('indicator', {}).watch(
      () => ({}),
      (result) => labels.push((result.state as { label: string }).label),
    )
    unmounts.push(stop)
    expect(labels.at(-1)).toBe('2 more')

    instance.update({ maxVisibleItems: 1, labels: { indicator: 'Show {count}' } })
    instance.settle()
    expect(labels.at(-1)).toBe('Show 2')
  })

  it('sets actionsRef once the Root is bound and clears it on unbind', () => {
    const actionsRef = { current: null as { measure(): void } | null }
    const instance = create({ actionsRef })
    items(instance, 2)
    expect(actionsRef.current).toBe(null)

    const root = mount(instance, 'root', { tag: 'div' })
    expect(typeof actionsRef.current?.measure).toBe('function')
    expect(root.element.getAttribute('data-orientation')).toBe('horizontal')
    root.unmount()
    expect(actionsRef.current).toBe(null)
  })
})
