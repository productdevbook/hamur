import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import {
  AutoPosts,
  Bare,
  DEFAULT_LABELS,
  LOADING_STATUS_DELAY,
  Loose,
  Misplaced,
  Nested,
  Posts,
  Static,
  THRESHOLD,
  VIRTUAL_POSTS,
  VirtualizedPosts,
  activeElement,
  after,
  announced,
  articles,
  before,
  byTestId,
  clickTrigger,
  createSource,
  drain,
  endPart,
  errorPart,
  fail,
  feed,
  finish,
  focus,
  keyDown,
  leave,
  like,
  loadedLabel,
  loadingPart,
  order,
  perform,
  ported,
  pressTrigger,
  post,
  pressKey,
  queryPost,
  queryTrigger,
  root,
  scrollLeft,
  scrollTop,
  scroller,
  sentinel,
  settle,
  settleScroll,
  statusRegion,
  tabStops,
  tick,
  trigger,
  useFarSentinels,
  useJsdomScrollerSizes,
  useObserverRecorder,
  useWarningClock,
  virtualizerPorted,
  watchStatus,
} from './fixtures'

const FEED_CHILD =
  /^(?=[^]*InfiniteScroll\.Feed)(?=[^]*InfiniteScroll\.Article)(?=[^]*presentation)/
const SENTINEL_IN_FEED =
  /^(?=[^]*InfiniteScroll\.Sentinel)(?=[^]*inside)(?=[^]*InfiniteScroll\.Feed)/
const END_SENTINEL_BEFORE =
  /^(?=[^]*InfiniteScroll\.Sentinel)(?=[^]*side="end")(?=[^]*before)(?=[^]*InfiniteScroll\.Feed)/
const UNLABELED_ARTICLE =
  /^(?=[^]*InfiniteScroll\.Article)(?=[^]*aria-label)(?=[^]*aria-labelledby)/
const VIRTUALIZER_COUNT = /^(?=[^]*Virtualizer)(?=[^]*InfiniteScroll\.Feed)(?=[^]*itemCount)/
const VIRTUALIZER_SCROLLER =
  /^(?=[^]*Virtualizer)(?=[^]*InfiniteScroll\.Feed)(?=[^]*scrollElement)(?=[^]*scroller)/
const NO_EDGE =
  /^(?=[^]*side="end")(?=[^]*hasMore)(?=[^]*InfiniteScroll\.Sentinel)(?=[^]*InfiniteScroll\.Trigger)/
const UNNAMED_TRIGGER = /^(?=[^]*InfiniteScroll\.Trigger)(?=[^]*text)(?=[^]*aria-label)/

const SIDES = ['start', 'end'] as const

const stop = (event: Event) => event.preventDefault()
const pageDown = (target?: HTMLElement) => pressKey('PageDown', {}, target)
const pageUp = (target?: HTMLElement) => pressKey('PageUp', {}, target)

const layoutArticles = () =>
  Array.from(feed().querySelectorAll('article, hamur-infinite-scroll-article'))

const idsFrom = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, offset) => first + offset)

async function flushWarnings() {
  await tick(50)
}

describe.skipIf(!ported)('<InfiniteScroll />', () => {
  const { render, renderToString } = createRenderer()
  const cleanups: Array<() => void> = []
  useFarSentinels()
  useJsdomScrollerSizes()

  afterEach(() => {
    vi.useRealTimers()
    while (cleanups.length > 0) {
      cleanups.pop()!()
    }
  })

  describe('markup', () => {
    it('renders the Root as a div without a role, holding the Feed and ending with an empty polite status region outside the Feed', async () => {
      await render(<Posts source={createSource()} />)

      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      expect(root().lastElementChild).toBe(statusRegion())
      expect(statusRegion()).toHaveAttribute('role', 'status')
      expect(statusRegion()).toHaveAttribute('aria-live', 'polite')
      expect(statusRegion()).toHaveAttribute('aria-atomic', 'true')
      expect(statusRegion().textContent).toBe('')
      expect(feed().contains(statusRegion())).toBe(false)
      expect(root().contains(feed())).toBe(true)
    })

    it.each([
      { name: 'aria-label', feedProps: {}, accessibleName: 'Posts' },
      {
        name: 'aria-labelledby',
        feedProps: { 'aria-label': undefined, 'aria-labelledby': 'title-1' },
        accessibleName: 'Post 1',
      },
    ])(
      'renders the Feed as a div with role="feed" named by the app’s $name',
      async ({ feedProps, accessibleName }) => {
        await render(<Posts source={createSource()} feedProps={feedProps} />)

        expect(feed().tagName).toBe('DIV')
        expect(feed()).toHaveAttribute('role', 'feed')
        expect(screen.getByRole('feed', { name: accessibleName })).toBe(feed())
      },
    )

    it('renders each Article as an article element with the implicit role and no role attribute', async () => {
      await render(<Posts source={createSource()} />)

      expect(articles()).toHaveLength(10)
      expect(screen.getAllByRole('article')).toHaveLength(10)
      for (const element of articles()) {
        expect(element.tagName).toBe('ARTICLE')
        expect(element).not.toHaveAttribute('role')
      }
    })

    it('writes data-index and aria-posinset (index + 1) from the Article’s index', async () => {
      await render(<Posts source={createSource()} />)

      articles().forEach((element, index) => {
        expect(element).toHaveAttribute('data-index', String(index))
        expect(element).toHaveAttribute('aria-posinset', String(index + 1))
      })
    })

    it('numbers the Articles by their order in the DOM when they have no index, renumbering after a prepend', async () => {
      const source = createSource({ first: 11, total: 30, mode: 'flags' })
      const { user } = await render(<Posts source={source} start indexed={false} />)

      expect(articles().map((element) => element.getAttribute('aria-posinset'))).toEqual(
        idsFrom(1, 10).map(String),
      )

      await clickTrigger(user, 'start')
      await finish(source, 'start')

      expect(order()).toEqual(idsFrom(1, 20))
      expect(articles().map((element) => element.getAttribute('aria-posinset'))).toEqual(
        idsFrom(1, 20).map(String),
      )
      expect(post(11)).toHaveAttribute('aria-posinset', '11')
    })

    it.each([
      { name: 'the mounted count', rootProps: {}, expected: '10' },
      { name: 'itemCount', rootProps: { itemCount: 25 }, expected: '25' },
      {
        name: 'totalCount over itemCount',
        rootProps: { itemCount: 25, totalCount: 100 },
        expected: '100',
      },
      {
        name: 'totalCount -1 from the app',
        rootProps: { itemCount: 25, totalCount: -1 },
        expected: '-1',
      },
    ])(
      'writes the same aria-setsize on every Article from $name',
      async ({ rootProps, expected }) => {
        await render(<Posts source={createSource()} rootProps={rootProps} />)

        for (const element of articles()) {
          expect(element).toHaveAttribute('aria-setsize', expected)
        }
      },
    )

    it('follows the mounted count for aria-setsize after a load when the app gives no count', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      expect(post(1)).toHaveAttribute('aria-setsize', '10')

      await clickTrigger(user)
      await finish(source)

      expect(articles()).toHaveLength(20)
      for (const element of articles()) {
        expect(element).toHaveAttribute('aria-setsize', '20')
      }
    })

    it('gives one Article tabindex 0, the first mounted, and every other tabindex -1, leaving controls inside in the tab order', async () => {
      await render(<Posts source={createSource()} />)

      expect(tabStops()).toEqual([post(1)])
      for (const element of articles().slice(1)) {
        expect(element).toHaveAttribute('tabindex', '-1')
      }
      expect(like(1).tabIndex).toBe(0)
      expect(like(5).tabIndex).toBe(0)
    })

    it('keeps tabindex 0 on the Article that last held focus after focus leaves', async () => {
      await render(<Posts source={createSource()} />)
      expect(tabStops()).toEqual([post(1)])

      await focus(post(4))
      await leave()

      expect(tabStops()).toEqual([post(4)])
      expect(post(1)).toHaveAttribute('tabindex', '-1')
    })

    it('gives tabindex 0 back to the first mounted Article when the one that held focus unmounts', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await focus(post(4))
      await leave()
      expect(tabStops()).toEqual([post(4)])

      await perform(() => source.replace([1, 2, 3, 5, 6, 7, 8, 9, 10]))

      expect(queryPost(4)).toBe(null)
      expect(tabStops()).toEqual([post(1)])
    })

    it('renders the Sentinels as divs without a role, the start one before the Feed and the end one after it, with data-side', async () => {
      const source = createSource({ first: 11, total: 30 })
      await render(<Posts source={source} start />)

      for (const side of SIDES) {
        expect(sentinel(side).tagName).toBe('DIV')
        expect(sentinel(side)).not.toHaveAttribute('role')
        expect(sentinel(side)).toHaveAttribute('data-side', side)
        expect(feed().contains(sentinel(side))).toBe(false)
      }
      expect(
        Boolean(
          sentinel('start').compareDocumentPosition(feed()) & Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true)
      expect(
        Boolean(feed().compareDocumentPosition(sentinel('end')) & Node.DOCUMENT_POSITION_FOLLOWING),
      ).toBe(true)
    })

    it('takes the end side for a Sentinel and a Trigger that are given none', async () => {
      await render(<Bare source={createSource()} />)

      expect(sentinel('end')).toHaveAttribute('data-side', 'end')
      expect(trigger('end')).toHaveAttribute('data-side', 'end')
    })

    it.each([
      { name: 'idle', rootProps: {}, status: 'idle' },
      { name: 'loading', rootProps: { loading: true }, status: 'loading' },
      { name: 'error', rootProps: { error: true }, status: 'error' },
      { name: 'ended', rootProps: { hasMore: false }, status: 'ended' },
      {
        name: 'loading over error and ended',
        rootProps: { loading: true, error: true, hasMore: false },
        status: 'loading',
      },
      {
        name: 'error over ended',
        rootProps: { error: true, hasMore: false },
        status: 'error',
      },
    ])('writes data-status="$status" on the Sentinel for $name', async ({ rootProps, status }) => {
      await render(<Posts source={createSource()} rootProps={rootProps} />)

      expect(sentinel()).toHaveAttribute('data-status', status)
    })

    it('writes the start side’s status from hasMoreStart, loadingStart and errorStart', async () => {
      const source = createSource({ first: 11, total: 30 })
      const { setProps } = await render(<Posts source={source} start />)
      expect(sentinel('start')).toHaveAttribute('data-status', 'idle')
      expect(sentinel('end')).toHaveAttribute('data-status', 'idle')

      await setProps({ rootProps: { loadingStart: true } })
      expect(sentinel('start')).toHaveAttribute('data-status', 'loading')
      expect(sentinel('end')).toHaveAttribute('data-status', 'idle')

      await setProps({ rootProps: { errorStart: true } })
      expect(sentinel('start')).toHaveAttribute('data-status', 'error')

      await setProps({ rootProps: { hasMoreStart: false } })
      expect(sentinel('start')).toHaveAttribute('data-status', 'ended')
    })

    it('ends the start side by default: hasMoreStart is false', async () => {
      await render(
        <Posts
          source={createSource({ first: 11 })}
          start
          rootProps={{ hasMoreStart: undefined }}
        />,
      )

      expect(sentinel('start')).toHaveAttribute('data-status', 'ended')
      expect(queryTrigger('start')).toBe(null)
    })

    it.each([
      { part: 'Loading', rootProps: { loading: true }, shown: loadingPart, text: 'Loading end' },
      { part: 'Error', rootProps: { error: true }, shown: errorPart, text: 'Could not load end' },
      { part: 'End', rootProps: { hasMore: false }, shown: endPart, text: 'No more end' },
    ])(
      'renders the $part part only while its side is in that state',
      async ({ rootProps, shown, text }) => {
        const { setProps } = await render(<Posts source={createSource()} />)
        expect(loadingPart()).toBe(null)
        expect(errorPart()).toBe(null)
        expect(endPart()).toBe(null)

        await setProps({ rootProps })

        expect(shown()).not.toBe(null)
        expect(shown()!.textContent).toBe(text)
        expect(shown()).toHaveAttribute('data-side', 'end')
        const others = [loadingPart, errorPart, endPart].filter((part) => part !== shown)
        for (const other of others) {
          expect(other()).toBe(null)
        }
      },
    )

    it('renders the state parts of the start Sentinel from the start side only', async () => {
      const source = createSource({ first: 11 })
      await render(<Posts source={source} start rootProps={{ loadingStart: true }} />)

      expect(loadingPart('start')).not.toBe(null)
      expect(loadingPart('start')).toHaveAttribute('data-side', 'start')
      expect(loadingPart('end')).toBe(null)
    })

    it('names the side of a Loading, Error, End and Trigger outside any Sentinel by their own side prop', async () => {
      const source = createSource({ first: 11 })
      const { setProps } = await render(<Loose source={source} />)
      expect(loadingPart('start')).toBe(null)
      expect(loadingPart('end')).toBe(null)
      expect(queryTrigger('end')).not.toBe(null)
      expect(queryTrigger('start')).not.toBe(null)

      await setProps({ rootProps: { loadingStart: true, hasMore: false } })

      expect(loadingPart('start')).not.toBe(null)
      expect(loadingPart('end')).toBe(null)
      expect(endPart('end')).not.toBe(null)
      expect(endPart('start')).toBe(null)
      expect(queryTrigger('end')).toBe(null)
      expect(queryTrigger('start')).not.toBe(null)
    })

    it('renders each Trigger as a button of type "button" named by its text, for its Sentinel’s side', async () => {
      await render(<Posts source={createSource({ first: 11 })} start />)

      for (const side of SIDES) {
        expect(trigger(side).tagName).toBe('BUTTON')
        expect(trigger(side)).toHaveAttribute('type', 'button')
        expect(trigger(side)).toHaveAttribute('data-side', side)
        expect(trigger(side).getAttribute('aria-disabled')).not.toBe('true')
        expect(trigger(side)).not.toHaveAttribute('disabled')
      }
      expect(screen.getAllByRole('button', { name: 'Load more' })).toHaveLength(2)
    })

    it('removes the Trigger of a side that has no more', async () => {
      const source = createSource({ first: 11 })
      const { setProps } = await render(<Posts source={source} start />)
      expect(queryTrigger('end')).not.toBe(null)
      expect(queryTrigger('start')).not.toBe(null)

      await setProps({ rootProps: { hasMore: false } })

      expect(queryTrigger('end')).toBe(null)
      expect(queryTrigger('start')).not.toBe(null)
    })

    it('writes data-loading on the Root and the Feed while either side loads, and not otherwise', async () => {
      const source = createSource({ first: 11 })
      const { setProps } = await render(<Posts source={source} start />)
      expect(root()).not.toHaveAttribute('data-loading')
      expect(feed()).not.toHaveAttribute('data-loading')

      await setProps({ rootProps: { loadingStart: true } })
      expect(root()).toHaveAttribute('data-loading')
      expect(feed()).toHaveAttribute('data-loading')

      await setProps({ rootProps: { loadingStart: false, loading: true } })
      expect(root()).toHaveAttribute('data-loading')
      expect(feed()).toHaveAttribute('data-loading')

      await setProps({ rootProps: {} })
      expect(root()).not.toHaveAttribute('data-loading')
      expect(feed()).not.toHaveAttribute('data-loading')
    })

    it('writes data-empty on the Root when no Article is loaded and no side is loading', async () => {
      const source = createSource({ count: 0 })
      const { setProps } = await render(<Posts source={source} />)
      expect(root()).toHaveAttribute('data-empty')

      await setProps({ rootProps: { loading: true } })
      expect(root()).not.toHaveAttribute('data-empty')

      await setProps({ rootProps: { loading: false, itemCount: 4 } })
      expect(root()).not.toHaveAttribute('data-empty')

      await setProps({ rootProps: { itemCount: 0 } })
      expect(root()).toHaveAttribute('data-empty')
    })

    it('does not write data-empty once an Article is loaded', async () => {
      await render(<Posts source={createSource()} />)

      expect(articles()).toHaveLength(10)
      expect(root()).not.toHaveAttribute('data-empty')
    })

    it('renders an End for an empty ended list, where the app writes its “No results”', async () => {
      await render(<Posts source={createSource({ count: 0 })} rootProps={{ hasMore: false }} />)

      expect(root()).toHaveAttribute('data-empty')
      expect(endPart()).not.toBe(null)
    })

    it.each([
      { part: 'Root', testId: 'root', tag: 'SECTION' },
      { part: 'Feed', testId: 'feed', tag: 'SECTION' },
      { part: 'Article', testId: 'post-1', tag: 'SECTION' },
      { part: 'Sentinel', testId: 'sentinel-end', tag: 'SECTION' },
    ])('renders the $part through render, className and style', async ({ part, testId, tag }) => {
      const props = {
        render: <section />,
        className: () => `custom-${part}`,
        style: () => ({ outline: '1px solid red' }),
      }
      await render(
        <Posts
          source={createSource()}
          rootProps={part === 'Root' ? props : {}}
          feedProps={part === 'Feed' ? props : {}}
          articleProps={(id) => (part === 'Article' && id === 1 ? props : {})}
          sentinelProps={{ end: part === 'Sentinel' ? props : {} }}
        />,
      )

      const element = byTestId(testId)
      expect(element.tagName).toBe(tag)
      expect(element).toHaveClass(`custom-${part}`)
      expect(element.style.outline).toMatch(/solid/)
      if (part === 'Feed') {
        expect(element).toHaveAttribute('role', 'feed')
      }
    })

    it('works around any content: a Root, a Sentinel and a Trigger with no Feed and no Article write no feed keys and no aria-busy', async () => {
      const source = createSource()
      // In a browser the Sentinel is in view at mount, where an automatic load would race the press.
      const { user } = await render(<Bare source={source} rootProps={{ mode: 'manual' }} />)

      expect(screen.queryByRole('feed')).toBe(null)
      expect(screen.queryAllByRole('article')).toHaveLength(0)
      expect(root().querySelector('[aria-busy]')).toBe(null)
      expect(root().querySelector('[aria-posinset]')).toBe(null)

      await clickTrigger(user)

      expect(source.reasons()).toEqual(['trigger-press'])
      expect(sentinel()).toHaveAttribute('data-status', 'loading')
      expect(root().querySelector('[aria-busy]')).toBe(null)
      expect(root()).toHaveAttribute('data-loading')
    })
  })

  describe('a feed that loads nothing', () => {
    useWarningClock()

    it('numbers its Articles with one tab stop, is not busy, says nothing and warns nothing', async () => {
      const warn = vi.spyOn(console, 'warn')
      const source = createSource()
      await render(<Static source={source} />)
      await flushWarnings()

      expect(feed()).not.toHaveAttribute('aria-busy')
      const items = screen.getAllByRole('article')
      expect(items.map((element) => element.getAttribute('aria-setsize'))).toEqual(['3', '3', '3'])
      expect(items.filter((element) => element.tabIndex === 0)).toEqual([post(1)])
      expect(announced()).toBe('')
      expect(source.calls).toHaveLength(0)
      expect(warn).not.toHaveBeenCalled()
    })

    it('moves by the Page keys, leaves Page Down at the last Article to the browser and leaves the Feed on Control + End', async () => {
      const source = createSource()
      await render(<Static source={source} />)
      await focus(post(1))

      await pageDown()
      expect(activeElement()).toBe(post(2))
      await pageDown()
      expect(activeElement()).toBe(post(3))
      await pageUp()
      expect(activeElement()).toBe(post(2))
      await pageDown()

      expect(await pageDown()).toBe(true)
      expect(activeElement()).toBe(post(3))

      expect(await pressKey('End', { ctrlKey: true })).toBe(false)
      expect(activeElement()).toBe(after())
      expect(source.calls).toHaveLength(0)
    })
  })

  describe('aria-busy', () => {
    it('sets aria-busy on the Feed from the call that starts a load to the render that ends it', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      expect(feed()).not.toHaveAttribute('aria-busy')

      await clickTrigger(user)
      expect(feed()).toHaveAttribute('aria-busy', 'true')
      expect(feed()).toHaveAttribute('data-loading')

      await finish(source)
      expect(feed()).not.toHaveAttribute('aria-busy')
    })

    it('sets aria-busy while the start side loads', async () => {
      const source = createSource({ first: 11 })
      const { user } = await render(<Posts source={source} start />)
      expect(feed()).not.toHaveAttribute('aria-busy')

      await clickTrigger(user, 'start')
      expect(feed()).toHaveAttribute('aria-busy', 'true')

      await finish(source, 'start')
      expect(feed()).not.toHaveAttribute('aria-busy')
    })

    it('clears aria-busy when the load fails', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      await clickTrigger(user)
      expect(feed()).toHaveAttribute('aria-busy', 'true')

      await fail(source)

      expect(feed()).not.toHaveAttribute('aria-busy')
      expect(sentinel()).toHaveAttribute('data-status', 'error')
    })

    it('clears aria-busy when the load ends in an empty page too', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      await clickTrigger(user)
      expect(feed()).toHaveAttribute('aria-busy', 'true')

      await finish(source, 'end', 0)

      expect(feed()).not.toHaveAttribute('aria-busy')
    })

    it('clears aria-busy at reset() for a load the app’s promise has not settled', async () => {
      const source = createSource({ mode: 'promise' })
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(<Posts source={source} rootProps={{ actionsRef }} />)
      await clickTrigger(user)
      expect(feed()).toHaveAttribute('aria-busy', 'true')

      await perform(() => actionsRef.current.reset())
      await settle()

      expect(feed()).not.toHaveAttribute('aria-busy')
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
    })
  })

  describe('load calls and the promise path', () => {
    it('calls onLoadMore with the reason, the side, the event, an AbortSignal that is not aborted and cancel()', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      expect(source.calls).toHaveLength(0)

      await clickTrigger(user)

      expect(source.calls).toHaveLength(1)
      const { details } = source.calls[0]
      expect(details.reason).toBe('trigger-press')
      expect(details.side).toBe('end')
      expect(details.event).toBeDefined()
      expect(details.signal).toBeInstanceOf(AbortSignal)
      expect(details.signal.aborted).toBe(false)
      expect(typeof details.cancel).toBe('function')
    })

    it('calls onLoadMore with side "start" for the start side', async () => {
      const source = createSource({ first: 11 })
      const { user } = await render(<Posts source={source} start />)

      await clickTrigger(user, 'start')

      expect(source.calls.map((call) => call.side)).toEqual(['start'])
      expect(source.calls[0].reason).toBe('trigger-press')
    })

    it('derives loading from a returned promise when the app passes no loading: the side loads until it settles', async () => {
      const source = createSource({ mode: 'promise' })
      const { user } = await render(<Posts source={source} />)
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(loadingPart()).toBe(null)

      await clickTrigger(user)
      expect(sentinel()).toHaveAttribute('data-status', 'loading')
      expect(loadingPart()).not.toBe(null)
      expect(feed()).toHaveAttribute('aria-busy', 'true')

      await finish(source)
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(loadingPart()).toBe(null)
      expect(articles()).toHaveLength(20)
    })

    it('derives error from a rejection, clears it at the next call, and the Trigger retries', async () => {
      const source = createSource({ mode: 'promise' })
      const { user } = await render(<Posts source={source} />)
      await clickTrigger(user)

      await fail(source)
      expect(sentinel()).toHaveAttribute('data-status', 'error')
      expect(errorPart()).not.toBe(null)
      expect(feed()).not.toHaveAttribute('aria-busy')

      await clickTrigger(user)
      expect(source.calls).toHaveLength(2)
      expect(errorPart()).toBe(null)
      expect(sentinel()).toHaveAttribute('data-status', 'loading')

      await finish(source)
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
    })

    it('lets a passed loading prop win over the promise', async () => {
      const source = createSource({ mode: 'promise' })
      const { user, setProps } = await render(
        <Posts source={source} rootProps={{ loading: false, mode: 'manual' }} />,
      )

      await clickTrigger(user)

      expect(source.calls).toHaveLength(1)
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(loadingPart()).toBe(null)

      await setProps({ rootProps: { loading: true, mode: 'manual' } })
      expect(sentinel()).toHaveAttribute('data-status', 'loading')
    })

    it('lets a passed error prop win over a rejection', async () => {
      const source = createSource({ mode: 'promise' })
      const { user } = await render(<Posts source={source} rootProps={{ error: false }} />)
      await clickTrigger(user)

      await fail(source)

      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(errorPart()).toBe(null)
    })

    it('clears a promise-derived error at reset()', async () => {
      const source = createSource({ mode: 'promise' })
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(<Posts source={source} rootProps={{ actionsRef }} />)
      await clickTrigger(user)
      await fail(source)
      expect(sentinel()).toHaveAttribute('data-status', 'error')

      await perform(() => actionsRef.current.reset())
      await settle()

      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(errorPart()).toBe(null)
    })

    it('aborts the signal at reset() and ignores the promise that settles afterwards', async () => {
      const source = createSource({ mode: 'promise' })
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(<Posts source={source} rootProps={{ actionsRef }} />)
      await clickTrigger(user)
      const { signal } = source.calls[0]
      expect(signal.aborted).toBe(false)

      await perform(() => actionsRef.current.reset())
      await settle()
      expect(signal.aborted).toBe(true)
      expect(sentinel()).toHaveAttribute('data-status', 'idle')

      await fail(source)

      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(errorPart()).toBe(null)
    })

    it('starts nothing when the app calls cancel(): the side stays idle, with no busy and no state', async () => {
      const source = createSource({ mode: 'promise' })
      source.onCall = (details) => details.cancel()
      const { user } = await render(<Posts source={source} />)

      await clickTrigger(user)

      expect(source.calls).toHaveLength(1)
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
      expect(loadingPart()).toBe(null)
      expect(feed()).not.toHaveAttribute('aria-busy')
      expect(trigger().getAttribute('aria-disabled')).not.toBe('true')
    })

    it('lets the same call start a load when the app does not cancel it', async () => {
      const source = createSource({ mode: 'promise' })
      const { user } = await render(<Posts source={source} />)

      await clickTrigger(user)

      expect(sentinel()).toHaveAttribute('data-status', 'loading')
      expect(feed()).toHaveAttribute('aria-busy', 'true')
    })
  })

  describe('the Trigger', () => {
    it('is aria-disabled and still focused while its side loads, and a press then starts nothing', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      await focus(trigger())
      expect(trigger().getAttribute('aria-disabled')).not.toBe('true')

      await clickTrigger(user)
      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      expect(trigger()).toHaveAttribute('data-loading')
      expect(trigger()).not.toHaveAttribute('disabled')
      expect(activeElement()).toBe(trigger())

      await clickTrigger(user)
      expect(source.calls).toHaveLength(1)

      await finish(source)
      expect(trigger().getAttribute('aria-disabled')).not.toBe('true')
      expect(trigger()).not.toHaveAttribute('data-loading')
    })

    it.each([
      { side: 'end', first: 1, newest: 11, count: 10 },
      { side: 'start', first: 11, newest: 1, count: 10 },
    ] as const)(
      'moves focus from the $side Trigger to the first new Article in document order when its load adds Articles',
      async ({ side, first, newest }) => {
        const source = createSource({ first })
        const { user } = await render(<Posts source={source} start />)
        await clickTrigger(user, side)
        expect(activeElement()).toBe(trigger(side))

        await finish(source, side)

        expect(articles()).toHaveLength(20)
        expect(activeElement()).toBe(post(newest))
      },
    )

    it('counts and focuses only end additions when a start load finishes first', async () => {
      const source = createSource({ first: 11, total: 50, mode: 'promise' })
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(<Posts source={source} start rootProps={{ actionsRef }} />)
      await perform(() => actionsRef.current.loadMore('start'))
      await clickTrigger(user)
      await finish(source, 'start', 5)
      await finish(source, 'end', 10)
      expect.soft(announced()).toBe(loadedLabel(10))
      expect(activeElement()).toBe(post(21))
    })

    it('leaves focus where the user moved it while the load ran', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      await clickTrigger(user)
      await focus(like(5))

      await finish(source)

      expect(activeElement()).toBe(like(5))
    })

    it('keeps focus on the Trigger when its load adds nothing and the side still has more', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      await clickTrigger(user)
      expect(activeElement()).toBe(trigger())

      await finish(source, 'end', 0)

      expect(articles()).toHaveLength(10)
      expect(activeElement()).toBe(trigger())
    })

    it('moves focus to the last Article of the end side when the focused Trigger goes because nothing more is left', async () => {
      const source = createSource()
      const { setProps } = await render(<Posts source={source} />)
      await focus(trigger())
      expect(activeElement()).toBe(trigger())

      await setProps({ rootProps: { hasMore: false } })

      expect(queryTrigger()).toBe(null)
      expect(activeElement()).toBe(post(10))
    })

    it('moves focus to the first Article when the focused start Trigger goes because nothing more is left', async () => {
      const source = createSource({ first: 11 })
      const { setProps } = await render(<Posts source={source} start />)
      await focus(trigger('start'))
      expect(activeElement()).toBe(trigger('start'))

      await setProps({ rootProps: { hasMoreStart: false } })

      expect(queryTrigger('start')).toBe(null)
      expect(activeElement()).toBe(post(11))
    })

    it('does not move focus when a Trigger without focus goes', async () => {
      const source = createSource()
      const { setProps } = await render(<Posts source={source} />)
      await focus(like(3))

      await setProps({ rootProps: { hasMore: false } })

      expect(queryTrigger()).toBe(null)
      expect(activeElement()).toBe(like(3))
    })

    it('retries after an error: a press calls onLoadMore again and clears the error', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} />)
      await clickTrigger(user)
      await fail(source)
      expect(errorPart()).not.toBe(null)
      expect(trigger().getAttribute('aria-disabled')).not.toBe('true')

      await clickTrigger(user)

      expect(source.calls).toHaveLength(2)
      expect(source.reasons()).toEqual(['trigger-press', 'trigger-press'])
      expect(errorPart()).toBe(null)
      expect(sentinel()).toHaveAttribute('data-status', 'loading')
    })

    it('loads on a press in manual mode with reason trigger-press', async () => {
      const source = createSource()
      const { user } = await render(<Posts source={source} rootProps={{ mode: 'manual' }} />)
      expect(source.calls).toHaveLength(0)

      await clickTrigger(user)

      expect(source.reasons()).toEqual(['trigger-press'])
    })

    it('is aria-disabled and starts nothing when the Root is disabled, though it stays focusable', async () => {
      const source = createSource()
      const { user, setProps } = await render(<Posts source={source} />)
      await clickTrigger(user)
      expect(source.calls).toHaveLength(1)
      await finish(source)

      await setProps({ rootProps: { disabled: true } })
      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      expect(trigger()).toHaveAttribute('data-disabled')
      expect(trigger()).not.toHaveAttribute('disabled')
      await focus(trigger())
      expect(activeElement()).toBe(trigger())
      await clickTrigger(user)

      expect(source.calls).toHaveLength(1)
    })

    it('takes a render prop with nativeButton={false} and still loads on a press', async () => {
      const source = createSource()
      const { user } = await render(
        <Posts source={source} triggerProps={{ render: <span />, nativeButton: false }} />,
      )

      expect(trigger().tagName).toBe('SPAN')
      expect(trigger()).toHaveAttribute('role', 'button')
      expect(trigger().tabIndex).toBe(0)

      await clickTrigger(user)

      expect(source.reasons()).toEqual(['trigger-press'])
    })
  })

  describe('disabled', () => {
    it('writes data-disabled on the Root and keeps the feed semantics and the status attributes', async () => {
      const source = createSource()
      const { setProps } = await render(<Posts source={source} />)
      expect(root()).not.toHaveAttribute('data-disabled')

      await setProps({ rootProps: { disabled: true } })

      expect(root()).toHaveAttribute('data-disabled')
      expect(feed()).toHaveAttribute('role', 'feed')
      expect(post(1)).toHaveAttribute('aria-posinset', '1')
      expect(sentinel()).toHaveAttribute('data-status', 'idle')
    })

    it.each([
      {
        name: 'a focus into the last Articles',
        run: async () => focus(post(10)),
      },
      {
        name: 'Page Down at the last Article',
        run: async () => {
          await focus(post(10))
          await pageDown()
        },
      },
    ])('starts no load from $name', async ({ run }) => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ disabled: true }} />)
      expect(source.calls).toHaveLength(0)

      await run(source)
      await settle()

      expect(source.calls).toHaveLength(0)
    })
  })

  describe('actionsRef', () => {
    it.each([
      { name: 'the end side by default', side: undefined, expected: 'end' },
      { name: 'the end side', side: 'end', expected: 'end' },
      { name: 'the start side', side: 'start', expected: 'start' },
    ])(
      'loadMore starts a load of $name with reason imperative-action',
      async ({ side, expected }) => {
        const source = createSource({ first: 11 })
        const actionsRef: { current: any } = { current: null }
        await render(<Posts source={source} start rootProps={{ actionsRef, mode: 'manual' }} />)
        expect(source.calls).toHaveLength(0)

        await perform(() => actionsRef.current.loadMore(side))

        expect(source.calls.map((call) => call.side)).toEqual([expected])
        expect(source.reasons()).toEqual(['imperative-action'])
        expect(sentinel(expected as 'start' | 'end')).toHaveAttribute('data-status', 'loading')
      },
    )

    it('loadMore ignores the mode and the cap on automatic loads', async () => {
      const source = createSource()
      const actionsRef: { current: any } = { current: null }
      await render(
        <Posts source={source} rootProps={{ actionsRef, mode: 'manual', maxAutoLoads: 0 }} />,
      )

      await perform(() => actionsRef.current.loadMore())

      expect(source.reasons()).toEqual(['imperative-action'])
    })

    it('loadMore retries a side in error', async () => {
      const source = createSource()
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(<Posts source={source} rootProps={{ actionsRef }} />)
      await clickTrigger(user)
      await fail(source)
      expect(sentinel()).toHaveAttribute('data-status', 'error')

      await perform(() => actionsRef.current.loadMore())

      expect(source.reasons()).toEqual(['trigger-press', 'imperative-action'])
      expect(errorPart()).toBe(null)
    })

    it.each([
      { name: 'ended', rootProps: { hasMore: false }, unguarded: { hasMore: true } },
      { name: 'disabled', rootProps: { disabled: true }, unguarded: { disabled: false } },
      { name: 'loading', rootProps: { loading: true }, unguarded: { loading: false } },
    ])('loadMore starts nothing for a side that is $name', async ({ rootProps, unguarded }) => {
      const source = createSource()
      const actionsRef: { current: any } = { current: null }
      const { setProps } = await render(
        <Posts source={source} rootProps={{ actionsRef, ...rootProps }} />,
      )

      await perform(() => actionsRef.current.loadMore())
      expect(source.calls).toHaveLength(0)

      await setProps({ rootProps: { actionsRef, ...unguarded } })
      await perform(() => actionsRef.current.loadMore())
      expect(source.reasons()).toEqual(['imperative-action'])
    })

    it('reset() aborts the pending signals of both sides', async () => {
      const source = createSource({ first: 11, mode: 'promise' })
      const actionsRef: { current: any } = { current: null }
      await render(<Posts source={source} start rootProps={{ actionsRef }} />)
      await perform(() => {
        actionsRef.current.loadMore('end')
        actionsRef.current.loadMore('start')
      })
      expect(source.calls).toHaveLength(2)
      expect(source.calls.map((call) => call.signal.aborted)).toEqual([false, false])

      await perform(() => actionsRef.current.reset())

      expect(source.calls.map((call) => call.signal.aborted)).toEqual([true, true])
    })
  })

  describe.skipIf(!isJSDOM)('focus trigger', () => {
    it.each([
      { id: 7, loads: 0 },
      { id: 8, loads: 1 },
      { id: 9, loads: 1 },
      { id: 10, loads: 1 },
    ])(
      'loads the end on a focus into Article $id of 10 only within the last three',
      async ({ id, loads }) => {
        const source = createSource()
        await render(<Posts source={source} />)
        expect(source.calls).toHaveLength(0)

        await focus(post(id))

        expect(source.calls).toHaveLength(loads)
        if (loads > 0) {
          expect(source.reasons()).toEqual(['focus-in'])
          expect(source.calls[0].side).toBe('end')
        }
      },
    )

    it('counts a focus into a control inside one of the last Articles', async () => {
      const source = createSource()
      await render(<Posts source={source} />)

      await focus(like(10))

      expect(source.reasons()).toEqual(['focus-in'])
    })

    it.each([
      { id: 13, loads: 1 },
      { id: 14, loads: 0 },
    ])(
      'loads the start on a focus into the Article with id $id of 11 to 20 only within the first three',
      async ({ id, loads }) => {
        const source = createSource({ first: 11 })
        await render(<Posts source={source} start />)
        expect(source.calls).toHaveLength(0)

        await focus(post(id))

        expect(source.calls).toHaveLength(loads)
        if (loads > 0) {
          expect(source.reasons()).toEqual(['focus-in'])
          expect(source.calls[0].side).toBe('start')
        }
      },
    )

    it('loads once while the load runs: moving focus through the last Articles starts no second load', async () => {
      const source = createSource()
      await render(<Posts source={source} />)

      await focus(post(8))
      await focus(post(9))
      await focus(post(10))

      expect(source.calls).toHaveLength(1)
    })

    it('counts the last Articles of itemCount, not of the Articles mounted', async () => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ itemCount: 25 }} />)

      await focus(post(10))
      expect(source.calls).toHaveLength(0)
    })

    it.each([
      { name: 'manual mode', blocked: { mode: 'manual' }, unblocked: { mode: 'auto' } },
      { name: 'a disabled Root', blocked: { disabled: true }, unblocked: { disabled: false } },
      { name: 'an error', blocked: { error: true }, unblocked: { error: false } },
      { name: 'an ended side', blocked: { hasMore: false }, unblocked: { hasMore: true } },
      { name: 'a side that is loading', blocked: { loading: true }, unblocked: { loading: false } },
    ])(
      'starts no load on a focus into the last Article under $name, and does once that guard is lifted',
      async ({ blocked, unblocked }) => {
        const source = createSource()
        const { setProps } = await render(<Posts source={source} rootProps={blocked} />)

        await focus(post(10))
        expect(source.calls).toHaveLength(0)

        await leave()
        await setProps({ rootProps: unblocked })
        await focus(post(10))

        expect(source.reasons()).toEqual(['focus-in'])
      },
    )
  })

  describe('keys', () => {
    it.each([
      { name: 'the Article', target: () => post(1) },
      { name: 'a control inside the Article', target: () => like(1) },
    ])(
      'moves focus to the next Article on Page Down from $name and handles the key',
      async ({ target }) => {
        await render(<Posts source={createSource()} />)
        await focus(target())
        expect(activeElement()).toBe(target())

        const notPrevented = await pageDown()

        expect(activeElement()).toBe(post(2))
        expect(notPrevented).toBe(false)
      },
    )

    it.each([
      { name: 'the Article', target: () => post(3) },
      { name: 'a control inside the Article', target: () => like(3) },
    ])(
      'moves focus to the previous Article on Page Up from $name and handles the key',
      async ({ target }) => {
        await render(<Posts source={createSource()} />)
        await focus(target())

        const notPrevented = await pageUp()

        expect(activeElement()).toBe(post(2))
        expect(notPrevented).toBe(false)
      },
    )

    it('moves tabindex 0 to the Article the Page keys focused', async () => {
      await render(<Posts source={createSource()} />)
      await focus(post(1))
      expect(tabStops()).toEqual([post(1)])

      await pageDown()
      await pageDown()

      expect(tabStops()).toEqual([post(3)])
    })

    it.skipIf(!isJSDOM)(
      'loads the end from Page Down at the last Article with the keyboard reason when focus did not already',
      async () => {
        const source = createSource()
        const { setProps } = await render(<Posts source={source} rootProps={{ mode: 'manual' }} />)
        await focus(post(10))
        await setProps({ rootProps: { mode: 'auto' } })
        expect(source.calls).toHaveLength(0)

        const notPrevented = await pageDown()

        expect(source.reasons()).toEqual(['keyboard'])
        expect(source.calls[0].side).toBe('end')
        expect(activeElement()).toBe(post(10))
        expect(notPrevented).toBe(false)
      },
    )

    it('focuses the end Trigger on Page Down at the last Article in manual mode, without a load', async () => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ mode: 'manual' }} />)
      await focus(post(10))

      await pageDown()

      expect(activeElement()).toBe(trigger())
      expect(source.calls).toHaveLength(0)
    })

    it('does not handle Page Down at the last Article of an ended side', async () => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ hasMore: false }} />)
      await focus(post(10))

      const notPrevented = await pageDown()

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(post(10))
      expect(source.calls).toHaveLength(0)
    })

    it.skipIf(!isJSDOM)(
      'requests a start load with reason keyboard on Page Up at the first Article in auto mode',
      async () => {
        const source = createSource({ first: 11 })
        const { setProps } = await render(
          <Posts source={source} start rootProps={{ mode: 'manual' }} />,
        )
        await focus(post(11))
        await setProps({ rootProps: { mode: 'auto' } })
        expect(source.calls).toHaveLength(0)

        const notPrevented = await pageUp()

        expect(source.reasons()).toEqual(['keyboard'])
        expect(source.calls[0].side).toBe('start')
        expect(activeElement()).toBe(post(11))
        expect(notPrevented).toBe(false)
      },
    )

    it('focuses the start Trigger on Page Up at the first Article in manual mode', async () => {
      const source = createSource({ first: 11 })
      await render(<Posts source={source} start rootProps={{ mode: 'manual' }} />)
      await focus(post(11))

      await pageUp()

      expect(activeElement()).toBe(trigger('start'))
      expect(source.calls).toHaveLength(0)
    })

    it('does not handle Page Up at the first Article while the start side has nothing more', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await focus(post(1))

      const notPrevented = await pageUp()

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(post(1))
      expect(source.calls).toHaveLength(0)
    })

    it('moves focus to the first tabbable element after the Feed on Control + End and the first one before it on Control + Home', async () => {
      await render(<Posts source={createSource()} triggers={false} />)
      await focus(post(3))

      const endNotPrevented = await pressKey('End', { ctrlKey: true })
      expect(activeElement()).toBe(after())
      expect(endNotPrevented).toBe(false)

      await focus(post(3))
      const homeNotPrevented = await pressKey('Home', { ctrlKey: true })
      expect(activeElement()).toBe(before())
      expect(homeNotPrevented).toBe(false)
    })

    it('reaches the end Trigger first on Control + End when the Trigger is the first tabbable element after the Feed', async () => {
      await render(<Posts source={createSource()} />)
      await focus(post(3))

      await pressKey('End', { ctrlKey: true })

      expect(activeElement()).toBe(trigger())
    })

    it('does not handle Control + End or Control + Home when nothing is tabbable after or before the Feed', async () => {
      await render(<Posts source={createSource()} triggers={false} outside={false} />)
      await focus(post(3))

      expect(await pressKey('End', { ctrlKey: true })).toBe(true)
      expect(await pressKey('Home', { ctrlKey: true })).toBe(true)
      expect(activeElement()).toBe(post(3))
    })

    it.each([
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Control', init: { ctrlKey: true } },
    ])('ignores Page Down with $name', async ({ init }) => {
      await render(<Posts source={createSource()} />)
      await focus(post(1))

      const notPrevented = await pressKey('PageDown', init)

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(post(1))
    })

    it.each([
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
    ])('ignores Control + End with $name', async ({ init }) => {
      await render(<Posts source={createSource()} triggers={false} />)
      await focus(post(1))

      const notPrevented = await pressKey('End', { ctrlKey: true, ...init })

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(post(1))
    })

    it.each([{ key: 'End' }, { key: 'Home' }])('ignores $key without Control', async ({ key }) => {
      await render(<Posts source={createSource()} triggers={false} />)
      await focus(post(3))

      const notPrevented = await pressKey(key)

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(post(3))
    })

    it.each([
      { name: 'Page Down', key: 'PageDown', init: {} },
      { name: 'Page Up', key: 'PageUp', init: {} },
      { name: 'Control + End', key: 'End', init: { ctrlKey: true } },
      { name: 'Control + Home', key: 'Home', init: { ctrlKey: true } },
    ])('leaves $name to a textarea inside an Article', async ({ key, init }) => {
      await render(<Posts source={createSource()} textarea triggers={false} />)
      await focus(byTestId('note-3'))

      const notPrevented = await pressKey(key, init)

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(byTestId('note-3'))
    })

    it('does not handle a key an inner handler already prevented', async () => {
      await render(<Posts source={createSource()} />)
      like(1).addEventListener('keydown', stop)
      cleanups.push(() => like(1).removeEventListener('keydown', stop))
      await focus(like(1))

      await keyDown('PageDown')

      expect(activeElement()).toBe(like(1))
    })

    it.each([
      { key: 'ArrowDown' },
      { key: 'ArrowUp' },
      { key: 'Home' },
      { key: 'End' },
      { key: 'Tab' },
      { key: 'a' },
    ])('does not handle $key from an Article', async ({ key }) => {
      await render(<Posts source={createSource()} triggers={false} />)
      await focus(post(3))

      const notPrevented = await pressKey(key)

      expect(notPrevented).toBe(true)
      expect(activeElement()).toBe(post(3))
    })

    it('lets only the innermost Feed act on Page Down in nested feeds', async () => {
      await render(<Nested source={createSource()} />)
      await focus(byTestId('inner-1'))

      await pageDown()

      expect(activeElement()).toBe(byTestId('inner-2'))
      expect(byTestId('outer-1')).toHaveAttribute('tabindex', '0')
      expect(byTestId('outer-2')).toHaveAttribute('tabindex', '-1')

      await pageDown(byTestId('inner-button-2'))
      expect(activeElement()).toBe(byTestId('inner-3'))
    })

    it('lets the outer Feed move between its own Articles from a control that is not in the inner Feed', async () => {
      await render(<Nested source={createSource()} />)
      await focus(byTestId('outer-1'))

      await pageDown()

      expect(activeElement()).toBe(byTestId('outer-2'))
    })
  })

  describe('modes and the cap on automatic loads', () => {
    it.each([
      { mode: 'manual', paused: true },
      { mode: 'auto', paused: false },
    ])('writes data-paused on every Sentinel only in $mode mode', async ({ mode, paused }) => {
      await render(<Posts source={createSource({ first: 11 })} start rootProps={{ mode }} />)

      for (const side of SIDES) {
        if (paused) {
          expect(sentinel(side)).toHaveAttribute('data-paused')
        } else {
          expect(sentinel(side)).not.toHaveAttribute('data-paused')
        }
      }
    })

    it('writes data-paused on a Sentinel when the Root switches from auto to manual and removes it back', async () => {
      const { setProps } = await render(
        <Posts source={createSource()} rootProps={{ mode: 'auto' }} />,
      )
      expect(sentinel()).not.toHaveAttribute('data-paused')

      await setProps({ rootProps: { mode: 'manual' } })
      expect(sentinel()).toHaveAttribute('data-paused')

      await setProps({ rootProps: { mode: 'auto' } })
      expect(sentinel()).not.toHaveAttribute('data-paused')
    })
  })

  describe('announcements', () => {
    useWarningClock()

    it('says nothing at mount', async () => {
      await render(<Posts source={createSource()} />)
      await tick(5000)

      expect(announced()).toBe('')
    })

    it('announces “loading” once a side has loaded for 1000 ms, not before', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await pressTrigger()

      await tick(LOADING_STATUS_DELAY - 1)
      expect(announced()).toBe('')

      await tick(1)
      expect(announced()).toBe(DEFAULT_LABELS.loading)
    })

    it('announces “loading” once per load', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await pressTrigger()
      const history = watchStatus()

      await tick(LOADING_STATUS_DELAY * 4)
      await history.flush()
      history.stop()

      expect(history.messages).toEqual([DEFAULT_LABELS.loading])
      expect(announced()).toBe(DEFAULT_LABELS.loading)
    })

    it('announces “loading” again for the next slow load', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await pressTrigger()
      await tick(LOADING_STATUS_DELAY)
      await finish(source)
      const history = watchStatus()

      await pressTrigger()
      await tick(LOADING_STATUS_DELAY)
      await history.flush()
      history.stop()

      expect(history.messages).toContain(DEFAULT_LABELS.loading)
    })

    it('says nothing of loading for a load that ends before 1000 ms, only how many Articles it added', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await pressTrigger()
      const history = watchStatus()
      await tick(LOADING_STATUS_DELAY - 500)
      expect(announced()).toBe('')

      await finish(source)
      await tick(LOADING_STATUS_DELAY * 3)
      await history.flush()
      history.stop()

      expect(history.messages).toEqual([loadedLabel(10)])
    })

    it.each([{ added: 10 }, { added: 5 }, { added: 1 }])(
      'announces “Items loaded: $added” for a load that added $added Articles',
      async ({ added }) => {
        const source = createSource()
        await render(<Posts source={source} />)
        await pressTrigger()
        expect(announced()).toBe('')

        await finish(source, 'end', added)

        expect(announced()).toBe(loadedLabel(added))
      },
    )

    it('announces the error at once, without waiting for the delay', async () => {
      const source = createSource()
      await render(<Posts source={source} />)
      await pressTrigger()
      expect(announced()).toBe('')

      await fail(source)

      expect(announced()).toBe(DEFAULT_LABELS.error)
    })

    it('announces the end when a side turns ended after a load', async () => {
      const source = createSource({ count: 10, total: 20 })
      await render(<Posts source={source} />)
      await pressTrigger()
      const history = watchStatus()

      await finish(source, 'end', 10)
      await history.flush()
      history.stop()

      expect(sentinel()).toHaveAttribute('data-status', 'ended')
      expect(history.messages).toContain(DEFAULT_LABELS.end)
    })

    it('does not announce the end for a side that is ended at mount', async () => {
      await render(<Posts source={createSource({ count: 20, total: 20 })} />)
      await tick(5000)

      expect(announced()).toBe('')
    })

    it('does not announce when the app cancels the call', async () => {
      const source = createSource()
      source.onCall = (details) => details.cancel()
      await render(<Posts source={source} />)

      await pressTrigger()
      await tick(LOADING_STATUS_DELAY * 3)

      expect(announced()).toBe('')
    })

    it.each([
      {
        key: 'loading',
        labels: { loading: 'Fetching posts' },
        run: async () => {
          await pressTrigger()
          await tick(LOADING_STATUS_DELAY)
        },
        expected: 'Fetching posts',
      },
      {
        key: 'loaded',
        labels: { loaded: '{count} more posts' },
        run: async (source: ReturnType<typeof createSource>) => {
          await pressTrigger()
          await finish(source, 'end', 7)
        },
        expected: '7 more posts',
      },
      {
        key: 'error',
        labels: { error: 'Network down, try again' },
        run: async (source: ReturnType<typeof createSource>) => {
          await pressTrigger()
          await fail(source)
        },
        expected: 'Network down, try again',
      },
    ])('writes the app’s labels.$key', async ({ labels, run, expected }) => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ labels }} />)

      await run(source)

      expect(announced()).toBe(expected)
    })

    it('writes the app’s labels.end when the side ends after a load', async () => {
      const source = createSource({ count: 10, total: 20 })
      await render(<Posts source={source} rootProps={{ labels: { end: 'That is all' } }} />)
      await pressTrigger()
      const history = watchStatus()

      await finish(source, 'end', 10)
      await history.flush()
      history.stop()

      expect(history.messages).toContain('That is all')
    })

    it.each([
      {
        key: 'loading',
        run: async () => {
          await pressTrigger()
          await tick(LOADING_STATUS_DELAY * 2)
        },
      },
      {
        key: 'loaded',
        run: async (source: ReturnType<typeof createSource>) => {
          await pressTrigger()
          await finish(source)
        },
      },
      {
        key: 'error',
        run: async (source: ReturnType<typeof createSource>) => {
          await pressTrigger()
          await fail(source)
        },
      },
    ])('says nothing for the $key message when its label is ""', async ({ key, run }) => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ labels: { [key]: '' } }} />)
      const history = watchStatus()

      await run(source)
      await history.flush()
      history.stop()

      expect(history.messages).toEqual([])
      expect(announced()).toBe('')
    })

    it('still speaks the other messages when one label is ""', async () => {
      const source = createSource()
      await render(<Posts source={source} rootProps={{ labels: { loaded: '' } }} />)
      await pressTrigger()

      await fail(source)

      expect(announced()).toBe(DEFAULT_LABELS.error)
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it.skipIf(!isJSDOM)(
      'warns once for a Feed child that is not an Article or a presentational wrapper',
      async () => {
        await expect(async () => {
          await render(<Misplaced source={createSource()} feedChild />)
          await flushWarnings()
        }).toWarnDev(FEED_CHILD)

        await expect(async () => {
          await tick(1000)
        }).not.toWarnDev()
      },
    )

    it.skipIf(!isJSDOM)('warns for a Sentinel inside the Feed', async () => {
      await expect(async () => {
        await render(<Misplaced source={createSource()} sentinelInFeed />)
        await flushWarnings()
      }).toWarnDev(SENTINEL_IN_FEED)
    })

    it.skipIf(!isJSDOM)('warns for an end Sentinel before the Feed', async () => {
      await expect(async () => {
        await render(<Misplaced source={createSource()} endSentinelBefore />)
        await flushWarnings()
      }).toWarnDev(END_SENTINEL_BEFORE)
    })

    it.skipIf(!isJSDOM)(
      'warns for an Article with neither aria-label nor aria-labelledby',
      async () => {
        await expect(async () => {
          await render(<Misplaced source={createSource()} unlabeled />)
          await flushWarnings()
        }).toWarnDev(UNLABELED_ARTICLE)
      },
    )

    it.skipIf(!isJSDOM || !virtualizerPorted)(
      'warns for a Virtualizer in the Feed without itemCount',
      async () => {
        await expect(async () => {
          await render(<Misplaced source={createSource()} virtualizer="no-count" />)
          await flushWarnings()
        }).toWarnDev(VIRTUALIZER_COUNT)
      },
    )

    it.skipIf(!isJSDOM || !virtualizerPorted)(
      'warns for a Virtualizer in the Feed that is its own scroller',
      async () => {
        await expect(async () => {
          await render(
            <Misplaced
              source={createSource()}
              virtualizer="own-scroller"
              rootProps={{ itemCount: 10 }}
            />,
          )
          await flushWarnings()
        }).toWarnDev(VIRTUALIZER_SCROLLER)
      },
    )

    it.skipIf(!isJSDOM)(
      'warns for a side with more and neither a Sentinel nor a Trigger for it',
      async () => {
        await expect(async () => {
          await render(<Misplaced source={createSource()} noEdge />)
          await flushWarnings()
        }).toWarnDev(NO_EDGE)
      },
    )

    it.skipIf(!isJSDOM)('warns for a Trigger without a text name', async () => {
      await expect(async () => {
        await render(<Misplaced source={createSource()} unnamedTrigger />)
        await flushWarnings()
      }).toWarnDev(UNNAMED_TRIGGER)
    })

    it.skipIf(!isJSDOM)('warns once per Root: a rerender repeats no warning', async () => {
      let update!: (props: object) => Promise<void>
      await expect(async () => {
        const result = await render(<Misplaced source={createSource()} feedChild />)
        update = result.setProps
        await flushWarnings()
      }).toWarnDev(FEED_CHILD)

      await expect(async () => {
        await update({ unlabeled: false })
        await tick(1000)
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)('warns about nothing for a well-formed feed', async () => {
      await expect(async () => {
        await render(<Posts source={createSource()} />)
        await flushWarnings()
      }).not.toWarnDev()
    })
  })

  describe('observers', () => {
    const observers = useObserverRecorder()

    it.skipIf(!isJSDOM)('observes each Sentinel with one IntersectionObserver', async () => {
      await render(<Posts source={createSource({ first: 11 })} start />)

      expect(observers.live()).toHaveLength(2)
      expect(observers.watching(sentinel('start'))).toBe(true)
      expect(observers.watching(sentinel('end'))).toBe(true)
    })

    it.skipIf(!isJSDOM)('creates one observer for a Root with only an end Sentinel', async () => {
      await render(<Posts source={createSource()} />)

      expect(observers.live()).toHaveLength(1)
    })

    it.skipIf(!isJSDOM)('watches from the scroll box that holds the Sentinel', async () => {
      await render(<Posts source={createSource()} />)

      expect(observers.live()[0].options?.root).toBe(scroller())
    })

    it.skipIf(!isJSDOM)('watches from the viewport when the page scrolls', async () => {
      await render(<Posts source={createSource()} scroller="page" />)

      expect(observers.live()).toHaveLength(1)
      expect(observers.live()[0].options?.root ?? null).toBe(null)
    })

    it.skipIf(!isJSDOM)(
      'watches from the viewport, not the html element, when the document element has overflow: auto',
      async () => {
        document.documentElement.style.overflow = 'auto'
        cleanups.push(() => {
          document.documentElement.style.overflow = ''
        })
        await render(<Posts source={createSource()} scroller="page" />)

        expect(observers.live()).toHaveLength(1)
        expect(observers.live()[0].options?.root ?? null).toBe(null)
      },
    )

    it.skipIf(!isJSDOM)('releases every observer when the Root unmounts', async () => {
      const { unmount } = await render(<Posts source={createSource({ first: 11 })} start />)
      expect(observers.live()).toHaveLength(2)

      unmount()

      expect(observers.live()).toHaveLength(0)
    })
  })

  describe('server and hydration', () => {
    const observers = useObserverRecorder()

    it('renders the Feed with its role and name, the Articles with aria-posinset and aria-setsize, the Sentinels, the Triggers and an empty status region', async () => {
      const source = createSource({ first: 11 })
      const { container } = await renderToString(
        <Posts source={source} start rootProps={{ totalCount: 30 }} />,
      )
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(server('feed')).toHaveAttribute('role', 'feed')
      expect(server('feed')).toHaveAttribute('aria-label', 'Posts')
      expect(server('post-11')).toHaveAttribute('aria-posinset', '1')
      expect(server('post-20')).toHaveAttribute('aria-posinset', '10')
      expect(server('post-11')).toHaveAttribute('aria-setsize', '30')
      expect(server('sentinel-start')).toHaveAttribute('data-side', 'start')
      expect(server('sentinel-end')).toHaveAttribute('data-side', 'end')
      expect(server('trigger-start')).toBeTruthy()
      expect(server('trigger-end')).toBeTruthy()
      const region = server('root').querySelector(':scope > [role="status"]') as HTMLElement
      expect(region.textContent).toBe('')
      expect(server('root').lastElementChild).toBe(region)
    })

    it('renders the state parts from the flags the app passed', async () => {
      const { container } = await renderToString(
        <Posts source={createSource()} rootProps={{ error: true }} />,
      )

      expect(container.querySelector('[data-testid="error-end"]')).toBeTruthy()
      expect(container.querySelector('[data-testid="loading-end"]')).toBe(null)
      expect(container.querySelector('[data-testid="sentinel-end"]')).toHaveAttribute(
        'data-status',
        'error',
      )
    })

    it('creates no observer on the server and one per Sentinel when the client takes over', async () => {
      const { hydrate } = await renderToString(<Posts source={createSource({ first: 11 })} start />)
      expect(observers.records).toHaveLength(0)

      await hydrate()
      await settle()

      expect(observers.live()).toHaveLength(2)
    })

    it('hydrates without a mismatch and then works', async () => {
      const source = createSource()
      const { hydrate } = await renderToString(<Posts source={source} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()
      await focus(post(1))
      await pageDown()

      expect(activeElement()).toBe(post(2))
      expect(screen.getByRole('feed', { name: 'Posts' })).toBe(feed())
      await act(() => (document.activeElement as HTMLElement | null)?.blur())
    })
  })

  describe('unmount', () => {
    it('aborts the signal of a pending load', async () => {
      const source = createSource({ mode: 'promise' })
      const { user, unmount } = await render(<Posts source={source} />)
      await clickTrigger(user)
      const { signal } = source.calls[0]
      expect(signal.aborted).toBe(false)

      unmount()

      expect(signal.aborted).toBe(true)
    })

    it('ignores a promise that settles after unmount: no warning and no error', async () => {
      const source = createSource({ mode: 'promise' })
      const { user, unmount } = await render(<Posts source={source} />)
      await clickTrigger(user)
      unmount()

      await expect(async () => {
        await expect(async () => {
          source.fail('end')
          await settle()
        }).not.toErrorDev()
      }).not.toWarnDev()
    })

    describe('with fake timers', () => {
      useWarningClock()

      it('leaves no timer behind: the pending “loading” announcement is cleared', async () => {
        const source = createSource()
        const { unmount } = await render(<Posts source={source} />)
        const baseline = vi.getTimerCount()
        await pressTrigger()
        expect(vi.getTimerCount()).toBeGreaterThan(baseline)

        unmount()

        expect(vi.getTimerCount()).toBeLessThanOrEqual(baseline)
      })
    })
  })
})

describe.skipIf(!ported || isJSDOM)('<InfiniteScroll /> in a layout', () => {
  const { render } = createRenderer()
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()!()
    }
  })

  describe('automatic loads', () => {
    it.each([
      { name: 'the default threshold', threshold: undefined, near: 380, within: 420 },
      { name: 'threshold 100', threshold: 100, near: 580, within: 620 },
    ])(
      'loads the end when the Sentinel comes within $name of the scroll box’s edge, and not before',
      async ({ threshold, near, within }) => {
        const source = createSource()
        await render(<AutoPosts source={source} rootProps={{ threshold }} />)
        await settleScroll()
        expect(source.calls).toHaveLength(0)

        await scrollTop(scroller(), near)
        expect(source.calls).toHaveLength(0)

        await scrollTop(scroller(), within)
        expect(source.reasons()).toEqual(['scroll'])
        expect(source.calls[0].side).toBe('end')
        expect(THRESHOLD).toBe(300)
      },
    )

    it('loads once while the load runs and again on the next arrival', async () => {
      const source = createSource()
      await render(<AutoPosts source={source} />)
      await scrollTop(scroller(), 420)
      expect(source.calls).toHaveLength(1)

      await scrollTop(scroller(), 450)
      await scrollTop(scroller(), 480)
      expect(source.calls).toHaveLength(1)

      await perform(() => source.finish('end'))
      await settleScroll()
      expect(articles()).toHaveLength(20)
      expect(source.calls).toHaveLength(1)

      await scrollTop(scroller(), 1100)
      expect(source.calls).toHaveLength(1)

      await scrollTop(scroller(), 1750)
      expect(source.calls).toHaveLength(2)
    })

    it('keeps loading until a short list fills the box, loading from the first render', async () => {
      const source = createSource({ count: 2, total: 100, pageSize: 3 })
      await render(<AutoPosts source={source} />)

      const finished = await drain(source)

      expect(finished).toBe(2)
      expect(source.calls.map((call) => call.loaded)).toEqual([2, 5])
      expect(source.reasons()).toEqual(['scroll', 'scroll'])
      expect(articles()).toHaveLength(8)
    })

    it('does not chain after a load that added nothing, and loads again after the user scrolls away and back', async () => {
      const source = createSource()
      await render(<AutoPosts source={source} />)
      await scrollTop(scroller(), 420)
      expect(source.calls).toHaveLength(1)

      await perform(() => source.finish('end', 0))
      await settleScroll()
      await settleScroll()
      expect(articles()).toHaveLength(10)
      expect(source.calls).toHaveLength(1)

      await scrollTop(scroller(), 0)
      expect(source.calls).toHaveLength(1)
      await scrollTop(scroller(), 420)
      expect(source.calls).toHaveLength(2)
    })

    it.each([
      { name: 'the page scrolls', html: '' },
      { name: 'the html element has overflow: auto', html: 'auto' },
    ])(
      'loads when the Sentinel nears the viewport’s edge and not at mount when $name',
      async ({ html }) => {
        document.documentElement.style.overflow = html
        cleanups.push(() => {
          document.documentElement.style.overflow = ''
          window.scrollTo(0, 0)
        })
        const source = createSource()
        await render(<AutoPosts source={source} scroller="page" />)
        await settleScroll()
        expect(window.scrollY).toBe(0)
        expect(source.calls).toHaveLength(0)

        await act(async () => {
          window.scrollTo(0, document.documentElement.scrollHeight)
        })
        await settleScroll()

        expect(source.reasons()).toEqual(['scroll'])
      },
    )

    it.each([
      { name: 'ended', blocked: { hasMore: false }, unblocked: { hasMore: true } },
      { name: 'failed', blocked: { error: true }, unblocked: { error: false } },
      { name: 'disabled', blocked: { disabled: true }, unblocked: { disabled: false } },
      { name: 'in manual mode', blocked: { mode: 'manual' }, unblocked: { mode: 'auto' } },
      { name: 'loading', blocked: { loading: true }, unblocked: { loading: false } },
    ])(
      'never loads a side that is $name, and loads it once the guard is lifted',
      async ({ blocked, unblocked }) => {
        const source = createSource()
        const { setProps } = await render(<AutoPosts source={source} rootProps={blocked} />)
        await scrollTop(scroller(), 420)
        expect(source.calls).toHaveLength(0)

        await setProps({ rootProps: unblocked })
        await scrollTop(scroller(), 0)
        await scrollTop(scroller(), 420)

        expect(source.reasons()).toEqual(['scroll'])
      },
    )

    it('does not load in manual mode however far the user scrolls, and a Trigger press then loads', async () => {
      const source = createSource()
      const { user } = await render(<AutoPosts source={source} rootProps={{ mode: 'manual' }} />)
      await scrollTop(scroller(), 700)
      expect(source.calls).toHaveLength(0)
      expect(sentinel()).toHaveAttribute('data-paused')

      await clickTrigger(user)

      expect(source.reasons()).toEqual(['trigger-press'])
    })
  })

  describe('prop: maxAutoLoads', () => {
    it('pauses a side after that many automatic loads: data-paused, no more scroll loads, the Trigger still loads, reset() resumes', async () => {
      const source = createSource({ count: 2, total: 100, pageSize: 1 })
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(
        <AutoPosts source={source} rootProps={{ maxAutoLoads: 2, actionsRef }} />,
      )
      await settleScroll()
      expect(source.calls).toHaveLength(1)
      expect(sentinel()).not.toHaveAttribute('data-paused')

      await perform(() => source.finish('end'))
      await settleScroll()
      expect(source.calls).toHaveLength(2)
      await perform(() => source.finish('end'))
      await settleScroll()
      await settleScroll()

      expect(source.calls).toHaveLength(2)
      expect(articles()).toHaveLength(4)
      expect(sentinel()).toHaveAttribute('data-paused')
      expect(sentinel()).toHaveAttribute('data-status', 'idle')

      await clickTrigger(user)
      expect(source.reasons()).toEqual(['scroll', 'scroll', 'trigger-press'])
      await perform(() => source.finish('end'))
      await settleScroll()
      expect(source.calls).toHaveLength(3)

      await perform(() => actionsRef.current.reset())
      await settleScroll()

      expect(sentinel()).not.toHaveAttribute('data-paused')
      expect(source.reasons()).toEqual(['scroll', 'scroll', 'trigger-press', 'scroll'])
    })
  })

  describe('prop: orientation="horizontal"', () => {
    it.each([
      { dir: 'ltr', near: 380, within: 420 },
      { dir: 'rtl', near: -380, within: -420 },
    ] as const)(
      'loads the end when the Sentinel comes within the threshold of the horizontal edge in $dir',
      async ({ dir, near, within }) => {
        const source = createSource()
        await render(
          <AutoPosts
            source={source}
            direction={dir}
            postSize={100}
            rootProps={{ orientation: 'horizontal' }}
          />,
        )
        await settleScroll()
        expect(source.calls).toHaveLength(0)

        await scrollLeft(scroller(), near)
        expect(source.calls).toHaveLength(0)

        await scrollLeft(scroller(), within)
        expect(source.reasons()).toEqual(['scroll'])
      },
    )
  })

  describe('the start side', () => {
    beforeEach(() => {
      const style = document.createElement('style')
      style.textContent =
        'hamur-infinite-scroll-feed, hamur-infinite-scroll-article:not([hidden]) {display:block}'
      document.head.append(style)
      return () => style.remove()
    })

    it.each([{ name: 'reset' }, { name: 'unmount' }])(
      'restores native anchoring on $name during a start load',
      async ({ name }) => {
        const source = createSource({ first: 11 })
        const actionsRef: { current: any } = { current: null }
        const { unmount } = await render(<Posts source={source} start rootProps={{ actionsRef }} />)
        const box = scroller()
        const content = feed()
        box.style.setProperty('overflow-anchor', 'auto', 'important')
        const during: string[] = []
        source.onCall = () => during.push(box.style.overflowAnchor, content.style.overflowAnchor)
        await perform(() => actionsRef.current.loadMore('start'))
        expect(during).toEqual(['none', 'none'])
        expect(source.pendingOn('start')).toBe(true)
        if (name === 'reset') await perform(() => actionsRef.current.reset())
        else unmount()
        expect(box.style.overflowAnchor).toBe('auto')
        expect(box.style.getPropertyPriority('overflow-anchor')).toBe('important')
        expect(content.style.overflowAnchor).toBe('')
      },
    )

    it.each([
      { name: 'the reader moves by the prepend height', anchor: 'auto', count: 1, top: 250 },
      { name: 'feed padding changes', anchor: 'auto', padding: 20, top: 670 },
      {
        name: 'the browser clamps a shrinking feed',
        anchor: 'none',
        shrink: true,
        count: 1,
        top: 150,
      },
      { name: 'a parent is scaled', anchor: 'none', transform: 'scale(0.8)', top: 650 },
      { name: 'a parent is zoomed', anchor: 'none', zoom: '0.8', top: 650 },
    ])(
      'preserves the reader position when $name',
      async ({ anchor, count = 5, padding, shrink, transform, zoom, top }) => {
        const source = createSource({ first: 11, count: 10, total: 30 })
        const actionsRef: { current: any } = { current: null }
        await render(
          <Posts
            source={source}
            start
            prependBefore={11}
            states={false}
            triggers={false}
            scrollerStyle={{ overflowAnchor: anchor, height: shrink ? '700px' : '300px' }}
            rootProps={{ actionsRef, mode: 'manual' }}
          />,
        )
        const box = scroller()
        if (transform) box.parentElement!.style.transform = transform
        if (zoom) box.parentElement!.style.zoom = zoom
        await scrollTop(box, 250)
        await perform(() => actionsRef.current.loadMore('start'))
        expect(source.pendingOn('start')).toBe(true)
        expect(box.scrollTop).toBe(250)
        await perform(() => {
          if (shrink) {
            post(11).hidden = true
            post(12).hidden = true
          } else {
            box.scrollTop = 150
          }
          if (padding) feed().style.paddingTop = padding + 'px'
          source.finish('start', count)
        })
        await settleScroll()
        await settleScroll()
        expect(layoutArticles()).toHaveLength(10 + count)
        if (shrink) expect(box.scrollHeight - box.clientHeight).toBe(200)
        expect(box.scrollTop).toBe(top)
        expect(box.style.overflowAnchor).toBe(anchor)
        expect(feed().style.overflowAnchor).toBe('')
      },
    )

    it.each([
      { name: 'with the browser’s scroll anchoring', anchor: 'auto', move: 0 },
      { name: 'without it', anchor: 'none', move: 0 },
      { name: 'after a reader scroll with anchoring', anchor: 'auto', move: 100 },
      { name: 'after a reader scroll without anchoring', anchor: 'none', move: 100 },
    ])(
      'keeps the first visible Article within 1 px of where it was after a prepend, $name',
      async ({ anchor, move }) => {
        const source = createSource({ first: 11, count: 10, total: 30 })
        const { setProps } = await render(
          <AutoPosts
            source={source}
            start
            prependBefore={move ? 11 : 0}
            states={false}
            triggers={false}
            scrollerStyle={{ overflowAnchor: anchor }}
            rootProps={{ hasMore: false, hasMoreStart: false }}
          />,
        )
        await scrollTop(scroller(), 700)
        await setProps({ rootProps: { hasMore: false } })
        await settleScroll()
        expect(source.calls).toHaveLength(0)

        await scrollTop(scroller(), 250)
        expect(source.reasons()).toEqual(['scroll'])
        expect(source.calls[0].side).toBe('start')
        const edge = scroller().getBoundingClientRect().top
        const visible = layoutArticles().find(
          (element) => element.getBoundingClientRect().bottom > edge + 1,
        )!
        const id = Number(visible.getAttribute('data-testid')!.slice('post-'.length))
        const offset = visible.getBoundingClientRect().top - edge

        await perform(() => {
          // The scroll event for this move will arrive after the prepend.
          if (move) scroller().scrollTop -= move
          source.finish('start')
        })
        await settleScroll()
        await settleScroll()

        expect(layoutArticles()).toHaveLength(20)
        const moved = post(id).getBoundingClientRect().top - scroller().getBoundingClientRect().top
        expect(Math.abs(moved - offset - move)).toBeLessThanOrEqual(1)
      },
    )
  })

  describe.skipIf(!virtualizerPorted)('with the Virtualizer', () => {
    it('focuses an Article the Virtualizer has not mounted on Page Down, scrolling it into view', async () => {
      const source = createSource({ count: VIRTUAL_POSTS, total: 10000, pageSize: 1000 })
      await render(<VirtualizedPosts source={source} rootProps={{ mode: 'manual' }} />)
      await focus(post(1))
      await scrollTop(scroller(), 500 * 100)
      expect(queryPost(1)).not.toBe(null)
      expect(queryPost(2)).toBe(null)

      await pageDown()
      await settleScroll()

      expect(queryPost(2)).not.toBe(null)
      expect(activeElement()).toBe(post(2))
    })

    it('keeps the focused Article mounted when it scrolls out of the window', async () => {
      const source = createSource({ count: VIRTUAL_POSTS, total: 10000, pageSize: 1000 })
      await render(<VirtualizedPosts source={source} rootProps={{ mode: 'manual' }} />)
      await scrollTop(scroller(), 400 * 100)
      expect(queryPost(1)).toBe(null)

      await scrollTop(scroller(), 0)
      await focus(post(1))
      await scrollTop(scroller(), 400 * 100)

      expect(queryPost(1)).not.toBe(null)
      expect(activeElement()).toBe(post(1))
    })

    it('writes aria-posinset from the Article’s index and the same aria-setsize on the rows it mounts', async () => {
      const source = createSource({ count: VIRTUAL_POSTS, total: 10000, pageSize: 1000 })
      await render(<VirtualizedPosts source={source} rootProps={{ mode: 'manual' }} />)
      await scrollTop(scroller(), 400 * 100)

      expect(post(401)).toHaveAttribute('aria-posinset', '401')
      expect(post(401)).toHaveAttribute('aria-setsize', '10000')
      expect(post(402)).toHaveAttribute('aria-setsize', '10000')
    })

    it('loads once for an arrival at the end of the posts held, however long the user stays', async () => {
      const source = createSource({ count: VIRTUAL_POSTS, total: 10000, pageSize: 1000 })
      await render(<VirtualizedPosts source={source} />)
      await settleScroll()
      expect(source.calls).toHaveLength(0)

      await scrollTop(scroller(), VIRTUAL_POSTS * 100 - 300)
      expect(source.reasons()).toEqual(['scroll'])

      await scrollTop(scroller(), VIRTUAL_POSTS * 100 - 320)
      await scrollTop(scroller(), VIRTUAL_POSTS * 100 - 300)
      expect(source.calls).toHaveLength(1)

      await perform(() => source.finish('end'))
      await settleScroll()
      expect(source.calls).toHaveLength(1)
    })

    it('keeps the first visible Article within 1 px after a prepend', async () => {
      const source = createSource({ first: 5001, count: 100, total: 10000, pageSize: 100 })
      const { setProps } = await render(
        <VirtualizedPosts source={source} start rootProps={{ hasMoreStart: false }} />,
      )
      await scrollTop(scroller(), 3000)
      await setProps({ rootProps: {} })
      await settleScroll()
      expect(source.calls).toHaveLength(0)

      await scrollTop(scroller(), 250)
      expect(source.calls.map((call) => call.side)).toEqual(['start'])
      const edge = scroller().getBoundingClientRect().top
      const visible = articles().find(
        (element) => element.getBoundingClientRect().bottom > edge + 1,
      )!
      const id = Number(visible.getAttribute('data-testid')!.slice('post-'.length))
      const offset = visible.getBoundingClientRect().top - edge

      await perform(() => source.finish('start'))
      await settleScroll()
      await settleScroll()

      const moved = post(id).getBoundingClientRect().top - scroller().getBoundingClientRect().top
      expect(Math.abs(moved - offset)).toBeLessThanOrEqual(1)
    })
  })
})
