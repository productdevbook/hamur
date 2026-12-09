// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('infiniteScrollPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let scroll: typeof import('../../src/infinite-scroll')
  let bindPart: typeof import('../../src/primitive').bindPart
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    scroll = await import('../../src/infinite-scroll')
    // The copy `infinite-scroll` imports after `loadKernel` reset the modules, which holds its `HELD`.
    ;({ bindPart } = await import('../../src/primitive'))
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(scroll.infiniteScrollPrimitive, {
      host: k.testHost.host(),
      options,
    })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }
  /** A Root with a Feed of `count` Articles and an end Sentinel holding its Trigger, Loading and End. */
  const feed = (count: number, options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const root = render(instance, 'root', 'div').element
    const list = render(instance, 'feed', 'div', {}, root).element
    const articles = Array.from(
      { length: count },
      (_, index) => render(instance, 'article', 'article', { key: `a${index}` }, list).element,
    )
    const sentinel = render(instance, 'sentinel', 'div', { key: 's', side: 'end' }, root).element
    const trigger = render(instance, 'trigger', 'button', { key: 't', side: 'end' }, sentinel)
    const loading = render(instance, 'loading', 'div', { key: 'l', side: 'end' }, sentinel)
    const end = render(instance, 'end', 'div', { key: 'e', side: 'end' }, sentinel)
    const status = render(instance, 'status', 'div', {}, root).element
    ;(instance.api as unknown as { afterRender(): void }).afterRender()
    return { instance, root, list, articles, sentinel, trigger, loading, end, status }
  }

  it('renders an empty Root, the Feed and the end Sentinel with its Trigger', async () => {
    const { root, list, sentinel, trigger, loading, end, status } = feed(0)
    await flush()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(list.getAttribute('role')).toBe('feed')
    expect(list.hasAttribute('aria-busy')).toBe(false)
    expect(sentinel.getAttribute('data-status')).toBe('idle')
    expect(trigger.element.isConnected).toBe(true)
    expect(trigger.element.getAttribute('type')).toBe('button')
    expect(loading.element.isConnected).toBe(false)
    expect(end.element.isConnected).toBe(false)
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('gives the Articles their place, the set size and one Tab stop', async () => {
    const { root, articles } = feed(3, { totalCount: 10 })
    await flush()
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(articles.map((article) => article.getAttribute('aria-posinset'))).toEqual([
      '1',
      '2',
      '3',
    ])
    expect(articles.map((article) => article.getAttribute('aria-setsize'))).toEqual([
      '10',
      '10',
      '10',
    ])
    expect(articles.map((article) => article.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
  })

  it('loads the end side from a Trigger press and shows Loading while the promise is pending', async () => {
    let settle: (() => void) | undefined
    const onLoadMore = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)))
    const { root, list, trigger, loading } = feed(1, { onLoadMore, mode: 'manual' })
    await flush()
    trigger.element.click()
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    expect((onLoadMore.mock.calls[0] as unknown[])[0]).toMatchObject({ side: 'end' })
    await flush()
    expect(root.hasAttribute('data-loading')).toBe(true)
    expect(list.getAttribute('aria-busy')).toBe('true')
    expect(loading.element.isConnected).toBe(true)
    expect(trigger.element.getAttribute('aria-disabled')).toBe('true')
    settle?.()
    await flush()
    expect(loading.element.isConnected).toBe(false)
    expect(trigger.element.hasAttribute('aria-disabled')).toBe(false)
  })

  it('renders End and no Trigger once the side has no more', async () => {
    const { sentinel, trigger, end } = feed(1, { hasMore: false })
    await flush()
    expect(sentinel.getAttribute('data-status')).toBe('ended')
    expect(trigger.element.isConnected).toBe(false)
    expect(end.element.isConnected).toBe(true)
    expect(end.element.getAttribute('data-side')).toBe('end')
  })

  it.each([
    { name: 'before', removedFirst: true },
    { name: 'after', removedFirst: false },
  ])(
    'moves focus to the last Article when the focused Trigger goes $name its binding is released',
    async ({ removedFirst }) => {
      const { instance, root, articles } = feed(2, { mode: 'manual' })
      const api = instance.api as unknown as { afterRender(): void }
      const trigger = document.createElement('button')
      root.append(trigger)
      const unbind = bindPart(instance as never, 'trigger', trigger, { key: 'b', side: 'end' })
      await flush()
      trigger.focus()
      expect(document.activeElement).toBe(trigger)
      instance.update({ mode: 'manual', hasMore: false } as never)
      if (removedFirst) trigger.remove()
      unbind()
      trigger.remove()
      api.afterRender()
      expect(document.activeElement).toBe(articles[1])
    },
  )

  it('holds the Trigger handlers while its side loads, with its public state not disabled', async () => {
    const onLoadMore = vi.fn(() => new Promise<void>(() => {}))
    const { instance, sentinel } = feed(1, { onLoadMore, mode: 'manual' })
    const onClick = vi.fn()
    const props = { key: 'b', side: 'end', onClick }
    const trigger = document.createElement('button')
    sentinel.append(trigger)
    const unbind = bindPart(instance as never, 'trigger', trigger, props)
    await flush()
    trigger.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    await flush()
    const { state } = instance.part('trigger' as never, props).evaluate(props)
    expect(Object.fromEntries(Object.entries(state as object))).toEqual({
      side: 'end',
      loading: true,
      disabled: false,
    })
    trigger.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    unbind()
  })

  it('assigns the actions while the Root is bound', async () => {
    const actionsRef = { current: null as unknown }
    const onLoadMore = vi.fn()
    const instance = create({ actionsRef, onLoadMore })
    const root = render(instance, 'root', 'div')
    await flush()
    ;(actionsRef.current as { loadMore(): void }).loadMore()
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    root.unmount()
    expect(actionsRef.current).toBe(null)
  })
})
