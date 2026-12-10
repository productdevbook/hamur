import { For, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { InfiniteScroll } from '../src/infinite-scroll'
import type { InfiniteScrollRootActions } from '../src/infinite-scroll'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})
afterEach(() => {
  vi.restoreAllMocks()
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props

/** A start Sentinel and an end Sentinel, each with its parts, around a Feed of articles. */
function posts(rootProps: Props = {}, count: () => number = () => 3) {
  return (
    <InfiniteScroll.Root data-testid="root" mode="manual" {...resolve(rootProps)}>
      <InfiniteScroll.Sentinel data-testid="sentinel-start" side="start">
        <InfiniteScroll.Trigger data-testid="trigger-start">Load earlier</InfiniteScroll.Trigger>
        <InfiniteScroll.Loading data-testid="loading-start">Loading earlier</InfiniteScroll.Loading>
        <InfiniteScroll.Error data-testid="error-start">Earlier failed</InfiniteScroll.Error>
        <InfiniteScroll.End data-testid="end-start">Beginning</InfiniteScroll.End>
      </InfiniteScroll.Sentinel>
      <InfiniteScroll.Feed data-testid="feed" aria-label="Posts">
        <For each={Array.from({ length: count() }, (_, index) => index)}>
          {(index) => (
            <InfiniteScroll.Article data-testid={`post-${index}`} aria-label={`Post ${index}`}>
              Post {index}
            </InfiniteScroll.Article>
          )}
        </For>
      </InfiniteScroll.Feed>
      <InfiniteScroll.Sentinel data-testid="sentinel-end">
        <InfiniteScroll.Trigger data-testid="trigger-end">Load more</InfiniteScroll.Trigger>
        <InfiniteScroll.Loading data-testid="loading-end">Loading more</InfiniteScroll.Loading>
        <InfiniteScroll.Error data-testid="error-end">Failed</InfiniteScroll.Error>
        <InfiniteScroll.End data-testid="end-end">The end</InfiniteScroll.End>
      </InfiniteScroll.Sentinel>
    </InfiniteScroll.Root>
  )
}

describe('InfiniteScroll idioms', () => {
  it('renders the root, the sentinels, the feed with its articles and the status region last', async () => {
    const { container } = render(() => posts({ hasMore: true, itemCount: 3, totalCount: 10 }))
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-loading')).toBe(false)
    const status = root.lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(q(container, 'sentinel-end').getAttribute('data-side')).toBe('end')
    expect(q(container, 'sentinel-end').getAttribute('data-status')).toBe('idle')
    expect(q(container, 'sentinel-end').hasAttribute('data-paused')).toBe(true)
    const feed = q(container, 'feed')
    expect(feed.getAttribute('role')).toBe('feed')
    expect(feed.hasAttribute('aria-busy')).toBe(false)
    const first = q(container, 'post-0')
    expect(first.tagName).toBe('ARTICLE')
    expect(first.getAttribute('aria-posinset')).toBe('1')
    expect(first.getAttribute('aria-setsize')).toBe('10')
    expect(first.tabIndex).toBe(0)
    expect(q(container, 'post-1').tabIndex).toBe(-1)
    expect(q(container, 'post-2').getAttribute('aria-posinset')).toBe('3')
  })

  it('gives the parts of a sentinel its side and shows only the parts that fit the side status', async () => {
    const { container } = render(() => posts({ hasMore: true, hasMoreStart: true }))
    await settle()
    expect(q(container, 'trigger-start').getAttribute('data-side')).toBe('start')
    expect(q(container, 'trigger-end').getAttribute('data-side')).toBe('end')
    expect(q(container, 'loading-start')).toBeNull()
    expect(q(container, 'error-end')).toBeNull()
    expect(q(container, 'end-end')).toBeNull()
  })

  it('renders the end part and no trigger once a side has no more', async () => {
    const { container } = render(() => posts({ hasMore: false }))
    await settle()
    expect(q(container, 'trigger-end')).toBeNull()
    expect(q(container, 'end-end').textContent).toBe('The end')
    expect(q(container, 'end-end').getAttribute('data-side')).toBe('end')
    expect(q(container, 'sentinel-end').getAttribute('data-status')).toBe('ended')
  })

  it('follows loading and error from the props: the parts, the busy feed and the disabled trigger', async () => {
    const [loading, setLoading] = createSignal(false)
    const [error, setError] = createSignal(false)
    const { container } = render(() =>
      posts(() => ({ hasMore: true, loading: loading(), error: error() })),
    )
    await settle()
    setLoading(true)
    await settle()
    expect(q(container, 'loading-end').textContent).toBe('Loading more')
    expect(q(container, 'root').hasAttribute('data-loading')).toBe(true)
    expect(q(container, 'feed').getAttribute('aria-busy')).toBe('true')
    const trigger = q(container, 'trigger-end')
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    expect(trigger.hasAttribute('data-loading')).toBe(true)
    expect(trigger.hasAttribute('disabled')).toBe(false)
    expect(q(container, 'sentinel-end').getAttribute('data-status')).toBe('loading')
    setLoading(false)
    setError(true)
    await settle()
    expect(q(container, 'loading-end')).toBeNull()
    expect(q(container, 'error-end').textContent).toBe('Failed')
    expect(q(container, 'trigger-end').hasAttribute('aria-disabled')).toBe(false)
  })

  it('loads the side from the trigger with the reason trigger-press, and derives loading from the promise', async () => {
    let finish!: () => void
    const onLoadMore = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const { container } = render(() => posts({ hasMore: true, onLoadMore }))
    await settle()
    await press(q(container, 'trigger-end'))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    const details = (onLoadMore.mock.calls[0] as unknown as [Record<string, unknown>])[0]
    expect(details.side).toBe('end')
    expect(details.reason).toBe('trigger-press')
    expect(details.signal).toBeInstanceOf(AbortSignal)
    expect(q(container, 'loading-end')).not.toBeNull()
    expect(q(container, 'feed').getAttribute('aria-busy')).toBe('true')
    await press(q(container, 'trigger-end'))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    finish()
    await settle()
    expect(q(container, 'loading-end')).toBeNull()
    expect(q(container, 'feed').hasAttribute('aria-busy')).toBe(false)
  })

  it('sets the error of a side from a rejected promise', async () => {
    const onLoadMore = vi.fn(() => Promise.reject(new Error('no')))
    const { container } = render(() => posts({ hasMore: true, onLoadMore }))
    await settle()
    await press(q(container, 'trigger-end'))
    await settle()
    expect(q(container, 'error-end')).not.toBeNull()
    expect(q(container, 'sentinel-end').getAttribute('data-status')).toBe('error')
  })

  it('loads the start side from its trigger', async () => {
    const onLoadMore = vi.fn()
    const { container } = render(() => posts({ hasMoreStart: true, onLoadMore }))
    await settle()
    await press(q(container, 'trigger-start'))
    expect((onLoadMore.mock.calls[0] as unknown as [Record<string, unknown>])[0].side).toBe('start')
  })

  it('does not load while disabled and marks the trigger', async () => {
    const [disabled, setDisabled] = createSignal(true)
    const onLoadMore = vi.fn()
    const { container } = render(() =>
      posts(() => ({ hasMore: true, disabled: disabled(), onLoadMore })),
    )
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(true)
    const trigger = q(container, 'trigger-end')
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    await press(trigger)
    expect(onLoadMore).not.toHaveBeenCalled()
    setDisabled(false)
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(false)
    await press(q(container, 'trigger-end'))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('gives actionsRef loadMore and reset', async () => {
    const actionsRef: { current: InfiniteScrollRootActions | null } = { current: null }
    const onLoadMore = vi.fn()
    const { container } = render(() => posts({ hasMore: true, onLoadMore, actionsRef }))
    await settle()
    const actions = actionsRef.current!
    expect(Object.keys(actions)).toHaveLength(2)
    expect(Object.keys(actions)).toEqual(expect.arrayContaining(['loadMore', 'reset']))
    actions.loadMore('end')
    await settle()
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    expect((onLoadMore.mock.calls[0] as unknown as [Record<string, unknown>])[0].reason).toBe(
      'imperative-action',
    )
    actions.reset()
    await settle()
    expect(q(container, 'loading-end')).toBeNull()
  })

  it('marks the root empty without items and follows the item count', async () => {
    const [count, setCount] = createSignal(0)
    const { container } = render(() => posts(() => ({ hasMore: true, itemCount: count() }), count))
    await settle()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    setCount(2)
    await settle()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(false)
    expect(q(container, 'post-1').getAttribute('aria-setsize')).toBe('2')
  })

  it('takes an article index and follows it', async () => {
    const [index, setIndex] = createSignal(4)
    const { container } = render(() => (
      <InfiniteScroll.Root mode="manual" hasMore={false} itemCount={10}>
        <InfiniteScroll.Feed aria-label="Posts">
          <InfiniteScroll.Article data-testid="post" index={index()} aria-label="Post">
            Post
          </InfiniteScroll.Article>
        </InfiniteScroll.Feed>
      </InfiniteScroll.Root>
    ))
    await settle()
    const post = q(container, 'post')
    expect(post.getAttribute('aria-posinset')).toBe('5')
    expect(post.getAttribute('data-index')).toBe('4')
    setIndex(7)
    await settle()
    expect(post.getAttribute('aria-posinset')).toBe('8')
    expect(post.getAttribute('data-index')).toBe('7')
  })

  it('renders two triggers of one side as two parts', async () => {
    const { container } = render(() => (
      <InfiniteScroll.Root mode="manual" hasMore>
        <InfiniteScroll.Sentinel>
          <InfiniteScroll.Trigger data-testid="one">One</InfiniteScroll.Trigger>
          <InfiniteScroll.Trigger data-testid="two">Two</InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
      </InfiniteScroll.Root>
    ))
    await settle()
    expect(q(container, 'one').textContent).toBe('One')
    expect(q(container, 'two').textContent).toBe('Two')
  })

  it('takes the state in class, style and render, and a function child', async () => {
    const { container } = render(() => (
      <InfiniteScroll.Root
        data-testid="root"
        mode="manual"
        hasMore
        className={(state) => (state.empty ? 'empty' : 'filled')}
      >
        <InfiniteScroll.Sentinel
          data-testid="sentinel"
          style={(state) => ({ 'z-index': state.status === 'idle' ? '2' : '1' })}
        >
          <InfiniteScroll.Trigger
            data-testid="trigger"
            render={(props, state) => <a {...props} data-side-state={state.side} />}
          >
            {(state: { side: string }) => <i data-testid="child">{state.side}</i>}
          </InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
      </InfiniteScroll.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('empty')
    expect(q(container, 'sentinel').style.zIndex).toBe('2')
    expect(q(container, 'trigger').tagName).toBe('A')
    expect(q(container, 'trigger').getAttribute('data-side-state')).toBe('end')
    expect(q(container, 'child').textContent).toBe('end')
  })

  it('renders a trigger that is not a native button with its role and keeps it focusable while loading', async () => {
    const { container } = render(() => (
      <InfiniteScroll.Root mode="manual" hasMore loading>
        <InfiniteScroll.Sentinel>
          <InfiniteScroll.Trigger
            data-testid="trigger"
            nativeButton={false}
            render={(props) => <div {...props} />}
          >
            Load
          </InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
      </InfiniteScroll.Root>
    ))
    await settle()
    const trigger = q(container, 'trigger')
    expect(trigger.tagName).toBe('DIV')
    expect(trigger.getAttribute('role')).toBe('button')
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    expect(trigger.tabIndex).toBe(0)
  })

  it('gives refs, attributes and handlers through on the parts', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    let feed: HTMLElement | undefined
    const { container } = render(() => (
      <InfiniteScroll.Root
        data-testid="root"
        mode="manual"
        ref={(element: HTMLElement) => (root = element)}
        title="posts"
        onClick={onClick}
      >
        <InfiniteScroll.Feed
          data-testid="feed"
          ref={(element: HTMLElement) => (feed = element)}
          aria-label="Posts"
          data-extra="x"
        />
      </InfiniteScroll.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(feed).toBe(q(container, 'feed'))
    expect(q(container, 'root').getAttribute('title')).toBe('posts')
    expect(q(container, 'feed').getAttribute('data-extra')).toBe('x')
    q(container, 'root').click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('moves the feed tab stop to the article that held focus last', async () => {
    const { container } = render(() => posts({ hasMore: true, itemCount: 3 }))
    await settle()
    expect(q(container, 'post-0').tabIndex).toBe(0)
    q(container, 'post-2').focus()
    await settle()
    expect(q(container, 'post-2').tabIndex).toBe(0)
    expect(q(container, 'post-0').tabIndex).toBe(-1)
  })

  it('warns once when the rendered trigger does not match nativeButton', async () => {
    const messages: string[] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      messages.push(args.map(String).join(' '))
    })
    render(() => (
      <InfiniteScroll.Root mode="manual" hasMore>
        <InfiniteScroll.Sentinel>
          <InfiniteScroll.Trigger render={(props) => <div {...props} />}>
            Load
          </InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
      </InfiniteScroll.Root>
    ))
    await settle()
    expect(
      messages.filter((message) => message.includes('expected a native <button>')),
    ).toHaveLength(1)
  })

  it('keeps the development warnings: an unnamed trigger, an unlabeled article and a side nothing can load', async () => {
    const messages: string[] = []
    const record = (...args: unknown[]) => messages.push(args.map(String).join(' '))
    vi.spyOn(console, 'warn').mockImplementation(record)
    vi.spyOn(console, 'error').mockImplementation(record)
    render(() => (
      <InfiniteScroll.Root mode="manual" hasMore hasMoreStart>
        <InfiniteScroll.Sentinel>
          <InfiniteScroll.Trigger />
        </InfiniteScroll.Sentinel>
        <InfiniteScroll.Feed aria-label="Posts">
          <InfiniteScroll.Article>No name</InfiniteScroll.Article>
        </InfiniteScroll.Feed>
      </InfiniteScroll.Root>
    ))
    await settle()
    await settle()
    expect(messages.some((message) => message.includes('InfiniteScroll.Trigger has no text'))).toBe(
      true,
    )
    expect(messages.some((message) => message.includes('InfiniteScroll.Article has neither'))).toBe(
      true,
    )
    expect(messages.some((message) => message.includes('side="start" has hasMoreStart'))).toBe(true)
  })
})
