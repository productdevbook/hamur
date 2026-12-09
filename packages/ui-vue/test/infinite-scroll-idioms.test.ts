import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InfiniteScroll } from '../src/infinite-scroll'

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
  await nextTick()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const flagged = (element: Element, name: string) => element.hasAttribute(name)

const articles = (count: number, extra: (index: number) => Record<string, unknown> = () => ({})) =>
  Array.from({ length: count }, (_, index) =>
    h(
      InfiniteScroll.Article,
      { 'data-testid': `article-${index}`, 'aria-label': `Item ${index}`, ...extra(index) },
      () => `Item ${index}`,
    ),
  )

const scroll = (
  rootProps: Record<string, unknown> = {},
  count = 3,
  side: Record<string, unknown> = {},
) =>
  h(InfiniteScroll.Root, { 'data-testid': 'root', mode: 'manual', ...rootProps }, () => [
    h(InfiniteScroll.Sentinel, { 'data-testid': 'sentinel-start', side: 'start' }, () => [
      h(InfiniteScroll.Loading, { 'data-testid': 'loading-start' }, () => 'Loading start'),
      h(InfiniteScroll.Trigger, { 'data-testid': 'trigger-start' }, () => 'Load earlier'),
    ]),
    h(InfiniteScroll.Feed, { 'data-testid': 'feed', 'aria-label': 'Posts' }, () => articles(count)),
    h(InfiniteScroll.Sentinel, { 'data-testid': 'sentinel-end', side: 'end', ...side }, () => [
      h(InfiniteScroll.Loading, { 'data-testid': 'loading' }, () => 'Loading'),
      h(InfiniteScroll.Error, { 'data-testid': 'error' }, () => 'Failed'),
      h(InfiniteScroll.End, { 'data-testid': 'end' }, () => 'The end'),
      h(InfiniteScroll.Trigger, { 'data-testid': 'trigger' }, () => 'Load more'),
    ]),
  ])

const render = () => h('div', [scroll({ totalCount: 10 })])

describe('InfiniteScroll: the idioms of the InfiniteScroll before the primitive', () => {
  it('renders a div Root with the status region as its last child, and the Feed and Articles', async () => {
    const container = mount(() => scroll({ totalCount: 10 }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    const status = root.lastElementChild as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    const feed = byId(container, 'feed')
    expect(feed.getAttribute('role')).toBe('feed')
    expect(feed.hasAttribute('aria-busy')).toBe(false)
    const article = byId(container, 'article-1')
    expect(article.tagName).toBe('ARTICLE')
    expect(article.getAttribute('aria-posinset')).toBe('2')
    expect(article.getAttribute('aria-setsize')).toBe('10')
    expect(flagged(root, 'data-empty')).toBe(false)
    expect(flagged(root, 'data-loading')).toBe(false)
  })

  it('numbers an Article by the index given, else by its place among the mounted Articles', async () => {
    const container = mount(() =>
      h(InfiniteScroll.Root, null, () => [
        h(InfiniteScroll.Feed, { 'aria-label': 'Posts' }, () => [
          h(
            InfiniteScroll.Article,
            { index: 40, 'aria-label': 'A', 'data-testid': 'indexed' },
            () => 'A',
          ),
          h(InfiniteScroll.Article, { 'aria-label': 'B', 'data-testid': 'plain' }, () => 'B'),
        ]),
      ]),
    )
    await settle()
    const indexed = byId(container, 'indexed')
    expect(indexed.getAttribute('data-index')).toBe('40')
    expect(indexed.getAttribute('aria-posinset')).toBe('41')
    expect(byId(container, 'plain').getAttribute('aria-posinset')).toBe('2')
    expect(byId(container, 'plain').getAttribute('data-index')).toBe('1')
  })

  it('marks an empty Root and shows End, and no Trigger, once a side has nothing more', async () => {
    const container = mount(() => scroll({ hasMore: false }, 0))
    await settle()
    expect(flagged(byId(container, 'root'), 'data-empty')).toBe(true)
    expect(byId(container, 'end').textContent).toBe('The end')
    expect(byId(container, 'end').getAttribute('data-side')).toBe('end')
    expect(byId(container, 'trigger')).toBeNull()
    expect(byId(container, 'loading')).toBeNull()
    expect(byId(container, 'error')).toBeNull()
    const sentinel = byId(container, 'sentinel-end')
    expect(sentinel.getAttribute('data-status')).toBe('ended')
    expect(sentinel.getAttribute('data-side')).toBe('end')
  })

  it('renders the end Trigger and takes its side from the Sentinel it is in', async () => {
    const container = mount(() => scroll({ hasMoreStart: true }))
    await settle()
    const trigger = byId(container, 'trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('data-side')).toBe('end')
    expect(trigger.hasAttribute('aria-disabled')).toBe(false)
    const start = byId(container, 'trigger-start')
    expect(start.getAttribute('data-side')).toBe('start')
    expect(byId(container, 'sentinel-start').getAttribute('data-status')).toBe('idle')
    expect(flagged(byId(container, 'sentinel-end'), 'data-paused')).toBe(true)
  })

  it('has no start Trigger while the start side has nothing to load', async () => {
    const container = mount(() => scroll({}))
    await settle()
    expect(byId(container, 'sentinel-start').getAttribute('data-status')).toBe('ended')
    expect(byId(container, 'trigger-start')).toBeNull()
  })

  it('calls onLoadMore from the Trigger with the side, a reason and a signal, and follows loading to idle', async () => {
    let finish: (() => void) | undefined
    const calls: { side: string; reason: string; signal: AbortSignal }[] = []
    const container = mount(() =>
      scroll({
        onLoadMore: (details: { side: string; reason: string; signal: AbortSignal }) => {
          calls.push(details)
          return new Promise<void>((resolve) => (finish = resolve))
        },
      }),
    )
    await settle()
    await press(byId(container, 'trigger'))
    expect(calls.length).toBe(1)
    expect(calls[0].side).toBe('end')
    expect(calls[0].reason).toBe('trigger-press')
    expect(calls[0].signal.aborted).toBe(false)
    const root = byId(container, 'root')
    expect(flagged(root, 'data-loading')).toBe(true)
    expect(byId(container, 'feed').getAttribute('aria-busy')).toBe('true')
    expect(byId(container, 'loading').textContent).toBe('Loading')
    const trigger = byId(container, 'trigger')
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    expect(flagged(trigger, 'data-loading')).toBe(true)
    expect(byId(container, 'sentinel-end').getAttribute('data-status')).toBe('loading')
    await press(trigger)
    expect(calls.length).toBe(1)
    finish?.()
    await wait(20)
    await settle()
    expect(flagged(root, 'data-loading')).toBe(false)
    expect(byId(container, 'loading')).toBeNull()
    expect(byId(container, 'trigger').hasAttribute('aria-disabled')).toBe(false)
  })

  it('shows Error after a rejection, retries from the Trigger, and takes controlled loading and error', async () => {
    let attempts = 0
    const container = mount(() =>
      scroll({
        onLoadMore: () => {
          attempts += 1
          return attempts === 1 ? Promise.reject(new Error('no')) : Promise.resolve()
        },
      }),
    )
    await settle()
    await press(byId(container, 'trigger'))
    await wait(20)
    await settle()
    expect(byId(container, 'error').textContent).toBe('Failed')
    expect(byId(container, 'sentinel-end').getAttribute('data-status')).toBe('error')
    await press(byId(container, 'trigger'))
    await wait(20)
    await settle()
    expect(attempts).toBe(2)
    expect(byId(container, 'error')).toBeNull()
  })

  it('follows a controlled loading, error and hasMore', async () => {
    const loading = ref(true)
    const error = ref(false)
    const hasMore = ref(true)
    const container = mount(() =>
      scroll({ loading: loading.value, error: error.value, hasMore: hasMore.value }),
    )
    await settle()
    expect(byId(container, 'loading')).toBeTruthy()
    expect(flagged(byId(container, 'root'), 'data-loading')).toBe(true)
    loading.value = false
    error.value = true
    await settle()
    expect(byId(container, 'loading')).toBeNull()
    expect(byId(container, 'error')).toBeTruthy()
    error.value = false
    hasMore.value = false
    await settle()
    expect(byId(container, 'end')).toBeTruthy()
    expect(byId(container, 'trigger')).toBeNull()
  })

  it('takes loading as a bare attribute, as a boolean prop', async () => {
    const container = mount(() => scroll({ loading: '' }))
    await settle()
    expect(byId(container, 'loading')).toBeTruthy()
  })

  it('does not call onLoadMore while disabled and marks the Root and the Trigger', async () => {
    const onLoadMore = vi.fn()
    const container = mount(() => scroll({ disabled: true, onLoadMore }))
    await settle()
    expect(flagged(byId(container, 'root'), 'data-disabled')).toBe(true)
    const trigger = byId(container, 'trigger')
    expect(flagged(trigger, 'data-disabled')).toBe(true)
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    await press(trigger)
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('keeps the Trigger focusable while its side loads unless focusableWhenDisabled is false', async () => {
    const container = mount(() => [
      scroll({ loading: true }),
      h('hr'),
      h(InfiniteScroll.Root, { loading: true }, () =>
        h(InfiniteScroll.Sentinel, null, () =>
          h(
            InfiniteScroll.Trigger,
            { 'data-testid': 'strict', focusableWhenDisabled: false },
            () => 'More',
          ),
        ),
      ),
    ])
    await settle()
    expect(byId(container, 'trigger').hasAttribute('disabled')).toBe(false)
    expect(byId(container, 'trigger').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'strict').hasAttribute('disabled')).toBe(true)
  })

  it('loads from loadMore on a side and resets through actionsRef', async () => {
    const actions: { current: any } = { current: null }
    const calls: { side: string; reason: string }[] = []
    mount(() =>
      scroll({
        hasMoreStart: true,
        actionsRef: actions,
        onLoadMore: (details: { side: string; reason: string }) => {
          calls.push(details)
        },
      }),
    )
    await settle()
    actions.current.loadMore('start')
    actions.current.loadMore()
    expect(calls.map((call) => [call.side, call.reason])).toEqual([
      ['start', 'imperative-action'],
      ['end', 'imperative-action'],
    ])
    expect(typeof actions.current.reset).toBe('function')
  })

  it('announces a load that lasts in the status region, after a delay', async () => {
    const container = mount(() =>
      scroll({ onLoadMore: () => new Promise(() => {}), labels: { loading: 'Fetching' } }, 2),
    )
    await settle()
    await press(byId(container, 'trigger'))
    const status = byId(container, 'root').lastElementChild as HTMLElement
    expect(status.textContent).toBe('')
    await wait(1200)
    await settle()
    expect(status.textContent).toBe('Fetching')
  })

  it('warns for an Article with no name and for a Sentinel inside the Feed', async () => {
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    const error = vi.mocked(console.error).mockImplementation(() => {})
    const container = mount(() =>
      h(InfiniteScroll.Root, { mode: 'manual' }, () =>
        h(InfiniteScroll.Feed, { 'aria-label': 'Posts' }, () => [
          h(InfiniteScroll.Article, null, () => 'Unnamed'),
          h(InfiniteScroll.Sentinel, null, () => 'Inside'),
        ]),
      ),
    )
    await settle()
    await wait(30)
    expect(container.querySelector('article')).toBeTruthy()
    const text = [...warn.mock.calls, ...error.mock.calls].flat().map(String).join('\n')
    expect(text).toMatch(/neither aria-label nor aria-labelledby/)
    expect(text).toMatch(/Sentinel is rendered inside InfiniteScroll.Feed/)
    warn.mockClear()
    error.mockClear()
  })

  it('takes class, style, render and ref like any part, and exposes the Root element as $el', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        InfiniteScroll.Root,
        {
          'data-testid': 'root',
          ref: element,
          class: 'a',
          style: { opacity: '0.5' },
        },
        () => [
          h(InfiniteScroll.Feed, { 'data-testid': 'feed', render: h('section') }, () => [
            h(
              InfiniteScroll.Article,
              { 'data-testid': 'article', 'aria-label': 'A', class: 'b' },
              () => 'A',
            ),
          ]),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.classList.contains('a')).toBe(true)
    expect(root.style.opacity).toBe('0.5')
    expect(element.value?.$el).toBe(root)
    expect(byId(container, 'feed').tagName).toBe('SECTION')
    expect(byId(container, 'feed').getAttribute('role')).toBe('feed')
    expect(byId(container, 'article').classList.contains('b')).toBe(true)
  })

  it('throws for a part outside a Root', () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(InfiniteScroll.Feed) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('InfiniteScrollRootContext is missing')
    logs.forEach((log) => (log as { mockClear?(): void }).mockClear?.())
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="feed"')
    expect(html).toContain('aria-setsize="10"')
    expect(html).toContain('role="status"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'article-2').getAttribute('aria-posinset')).toBe('3')
    await press(byId(container, 'trigger'))
    expect(byId(container, 'root').lastElementChild?.getAttribute('role')).toBe('status')
  })
})
