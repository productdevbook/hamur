import * as React from 'react'
import * as InfiniteScrollModule from '@base-ui/react/infinite-scroll'
import { afterEach, beforeEach, vi } from 'vitest'
import { isJSDOM } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { perform, settle, tick, useWarningClock } from '../neutral/timing'
import { focus, keyDown, pressKey } from '../scheduler/fixtures'
import {
  Virtualizer,
  ported as virtualizerPorted,
  scrollLeft,
  scrollTop,
  settle as settleScroll,
  useJsdomScrollerSizes,
} from '../virtualizer/fixtures'

export { perform, settle, tick, useWarningClock }
export { focus, keyDown, pressKey }
export { scrollLeft, scrollTop, settleScroll, useJsdomScrollerSizes, virtualizerPorted }

/**
 * Shared by the Infinite Scroll suite. Upstream has no infinite scroll: decision 75
 * (`docs/design/log/infinite-scroll.md`: the 52 rows, the API and the neutral suite plan) is the
 * spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `InfiniteScroll`, and the suite skips (`ported`) instead of failing to link.
 *
 * In a browser the Sentinels sit where the layout puts them, and a Root in `auto` mode would load
 * whenever one is near; `Posts` therefore defaults to `mode="manual"` outside jsdom, where
 * `useFarSentinels` keeps them far. The layout tests pass `mode: 'auto'` themselves.
 *
 * Test ids: `before`, `after`, `root`, `scroller`, `feed`, `post-<id>`, `title-<id>`, `like-<id>`,
 * `note-<id>`, and for each side `sentinel-<side>`, `trigger-<side>`, `loading-<side>`,
 * `error-<side>`, `end-<side>`. The status region is the Root's own `role="status"` child.
 */
export const InfiniteScroll = (InfiniteScrollModule as Record<string, any>).InfiniteScroll
export const ported = InfiniteScroll != null

export type Side = 'start' | 'end'

export const DEFAULT_LABELS = {
  loading: 'Loading more items',
  loaded: 'Items loaded: {count}',
  error: 'Could not load more items',
  end: 'No more items',
}

export const loadedLabel = (count: number) =>
  DEFAULT_LABELS.loaded.replace('{count}', String(count))

export const LOADING_STATUS_DELAY = 1000
export const THRESHOLD = 300
export const FOCUS_EDGE = 3
export const POST_SIZE = 100
export const SCROLLER_SIZE = 300

// ---------------------------------------------------------------------------------------------
// The fake source: the posts the app holds and the loads it was asked for.

export interface LoadCall {
  side: Side
  reason: string
  details: any
  signal: AbortSignal
  /** The number of posts the app held when the call came. */
  loaded: number
}

interface Pending {
  side: Side
  call: LoadCall
  resolve(): void
  reject(error: unknown): void
}

export interface SourceOptions {
  /** The id of the first post held. */
  first?: number
  /** How many posts are held at the start. */
  count?: number
  /** The last id that exists (the first is 1). */
  total?: number
  pageSize?: number
  /**
   * `flags`: the app keeps `loading` and `error` and passes them (the call returns nothing).
   * `promise`: the call returns a promise that `finish` and `fail` settle, and no flag is passed.
   */
  mode?: 'flags' | 'promise'
}

export function createSource(options: SourceOptions = {}) {
  const { first = 1, count = 10, total = 30, pageSize = 10, mode = 'flags' } = options
  let ids = Array.from({ length: count }, (_, offset) => first + offset)
  const listeners = new Set<() => void>()
  const pending: Pending[] = []
  const calls: LoadCall[] = []
  const loading = { start: false, end: false }
  const error = { start: false, end: false }

  const notify = () => {
    listeners.forEach((listener) => listener())
  }

  const source = {
    mode,
    pageSize,
    calls,
    pending,
    loading,
    error,
    onCall: null as null | ((details: any) => void),
    get ids() {
      return ids
    },
    hasMore(side: Side) {
      if (ids.length === 0) {
        return side === 'end'
      }
      return side === 'end' ? ids[ids.length - 1] < total : ids[0] > 1
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    load: (details: any): Promise<void> | undefined => {
      const side = details.side as Side
      const call: LoadCall = {
        side,
        reason: details.reason,
        details,
        signal: details.signal,
        loaded: ids.length,
      }
      calls.push(call)
      source.onCall?.(details)
      if (details.isCanceled) {
        return mode === 'promise' ? new Promise<void>(() => {}) : undefined
      }
      if (mode === 'flags') {
        loading[side] = true
        error[side] = false
        pending.push({ side, call, resolve() {}, reject() {} })
        notify()
        return undefined
      }
      return new Promise<void>((resolve, reject) => {
        pending.push({ side, call, resolve, reject })
      })
    },
    callsOn(side: Side) {
      return calls.filter((call) => call.side === side)
    },
    reasons() {
      return calls.map((call) => call.reason)
    },
    pendingOn(side: Side) {
      return pending.some((entry) => entry.side === side)
    },
    /** Adds the next `n` posts of `side` (the page size by default) and settles its oldest load. */
    finish(side: Side = 'end', n: number = pageSize) {
      const index = pending.findIndex((entry) => entry.side === side)
      if (index === -1) {
        throw new Error(`Infinite Scroll test: no pending ${side} load to finish.`)
      }
      const [entry] = pending.splice(index, 1)
      let added = 0
      if (side === 'end') {
        const last = ids.length === 0 ? first - 1 : ids[ids.length - 1]
        added = Math.max(0, Math.min(n, total - last))
        ids = [...ids, ...Array.from({ length: added }, (_, offset) => last + 1 + offset)]
      } else {
        const lowest = ids[0]
        added = Math.max(0, Math.min(n, lowest - 1))
        ids = [...Array.from({ length: added }, (_, offset) => lowest - added + offset), ...ids]
      }
      loading[side] = false
      notify()
      entry.resolve()
      return added
    },
    /** Fails the oldest pending load of `side`. */
    fail(side: Side = 'end') {
      const index = pending.findIndex((entry) => entry.side === side)
      if (index === -1) {
        throw new Error(`Infinite Scroll test: no pending ${side} load to fail.`)
      }
      const [entry] = pending.splice(index, 1)
      loading[side] = false
      error[side] = true
      notify()
      entry.reject(new Error('Network down'))
    },
    /** Replaces the posts held, as a filter or a refresh by the app would. */
    replace(next: number[]) {
      ids = next
      notify()
    },
  }
  return source
}

export type Source = ReturnType<typeof createSource>

/** Finishes every load that is pending or comes while settling, up to `limit`; returns how many. */
export async function drain(source: Source, limit = 10, n?: number) {
  let finished = 0
  for (let index = 0; index < limit; index += 1) {
    await settleScroll()
    const entry = source.pending[0]
    if (!entry) {
      break
    }
    await perform(() => {
      source.finish(entry.side, n)
    })
    finished += 1
  }
  await settleScroll()
  return finished
}

export async function finish(source: Source, side: Side = 'end', n?: number) {
  await perform(() => {
    source.finish(side, n)
  })
  await settle()
}

export async function fail(source: Source, side: Side = 'end') {
  await perform(() => {
    source.fail(side)
  })
  await settle()
}

// ---------------------------------------------------------------------------------------------
// The fixtures.

export interface PostsProps {
  /** Keep existing Articles mounted even in the unkeyed neutral renderer. */
  prependBefore?: number
  source: Source
  rootProps?: Record<string, any>
  feedProps?: Record<string, any>
  /** Props for the post with this id's Article. */
  articleProps?: (id: number) => Record<string, any>
  sentinelProps?: Partial<Record<Side, Record<string, any>>>
  triggerProps?: Record<string, any>
  /** Renders the start Sentinel before the Feed. */
  start?: boolean
  /** Renders a Trigger in each Sentinel. */
  triggers?: boolean
  /** Renders Loading, Error and End in each Sentinel. */
  states?: boolean
  /** Gives each Article its `index` (its place among the posts held). */
  indexed?: boolean
  /** Gives each Article a textarea. */
  textarea?: boolean
  /** Renders a button before and one after the Root. */
  outside?: boolean
  /** `box`: a scroll box; `page`: the page scrolls; `none`: no wrapper. */
  scroller?: 'box' | 'page' | 'none'
  direction?: 'ltr' | 'rtl'
  postSize?: number
  scrollerStyle?: Record<string, any>
}

function useSource(source: Source) {
  const [, rerender] = React.useState(0)
  React.useEffect(
    () =>
      source.subscribe(() => {
        rerender((version: number) => version + 1)
      }),
    [source],
  )
}

function Edge(props: {
  side: Side
  triggers: boolean
  states: boolean
  triggerProps?: Record<string, any>
  sentinelProps?: Record<string, any>
  horizontal: boolean
}) {
  const { side, triggers, states, triggerProps, sentinelProps, horizontal } = props
  return (
    <InfiniteScroll.Sentinel
      side={side}
      data-testid={`sentinel-${side}`}
      style={horizontal ? { flex: 'none' } : undefined}
      {...sentinelProps}
    >
      {states ? (
        <React.Fragment>
          <InfiniteScroll.Loading data-testid={`loading-${side}`}>
            {`Loading ${side}`}
          </InfiniteScroll.Loading>
          <InfiniteScroll.Error data-testid={`error-${side}`}>
            {`Could not load ${side}`}
          </InfiniteScroll.Error>
          <InfiniteScroll.End data-testid={`end-${side}`}>{`No more ${side}`}</InfiniteScroll.End>
        </React.Fragment>
      ) : null}
      {triggers ? (
        <InfiniteScroll.Trigger data-testid={`trigger-${side}`} {...triggerProps}>
          Load more
        </InfiniteScroll.Trigger>
      ) : null}
    </InfiniteScroll.Sentinel>
  )
}

function Post(props: {
  id: number
  index: number | undefined
  textarea: boolean
  size: number
  horizontal: boolean
  extra: Record<string, any>
}) {
  const { id, index, textarea, size, horizontal, extra } = props
  return (
    <InfiniteScroll.Article
      index={index}
      aria-labelledby={`title-${id}`}
      data-testid={`post-${id}`}
      style={
        horizontal
          ? { boxSizing: 'border-box', width: `${size}px`, flex: 'none', height: '60px' }
          : { boxSizing: 'border-box', height: `${size}px`, overflow: 'hidden' }
      }
      {...extra}
    >
      <h3 id={`title-${id}`} data-testid={`title-${id}`}>{`Post ${id}`}</h3>
      <button type="button" data-testid={`like-${id}`}>
        Like
      </button>
      {textarea ? <textarea data-testid={`note-${id}`} aria-label={`Note ${id}`} /> : null}
    </InfiniteScroll.Article>
  )
}

/** The flags the app passes, from the source; none in `promise` mode. */
export function flagsOf(source: Source) {
  return source.mode === 'flags'
    ? {
        loading: source.loading.end,
        error: source.error.end,
        loadingStart: source.loading.start,
        errorStart: source.error.start,
      }
    : {}
}

/**
 * `Posts`: posts in a 300 px scroll box (100 px each), an end Sentinel after the Feed with its
 * Loading, Error, End and Trigger, a start Sentinel before it when `start`, and a button before
 * and after the Root. The app holds the posts in `source`, which `finish` and `fail` settle.
 */
export function Posts(props: PostsProps) {
  const {
    source,
    rootProps = {},
    feedProps = {},
    articleProps,
    sentinelProps = {},
    triggerProps,
    start = false,
    triggers = true,
    states = true,
    indexed = true,
    textarea = false,
    outside = true,
    scroller = 'box',
    direction = 'ltr',
    postSize = POST_SIZE,
    scrollerStyle,
  } = props
  useSource(source)
  const horizontal = rootProps.orientation === 'horizontal'
  const size = scroller === 'page' ? Math.ceil(window.innerHeight) : postSize

  const added = source.ids.filter((id) => id < (props.prependBefore ?? 0)).length
  const posts = source.ids.map((id, index) => (
    <Post
      key={id}
      id={id}
      index={indexed ? index : undefined}
      textarea={textarea}
      size={size}
      horizontal={horizontal}
      extra={articleProps?.(id) ?? {}}
    />
  ))
  const content = (
    <React.Fragment>
      {start ? (
        <Edge
          side="start"
          triggers={triggers}
          states={states}
          triggerProps={triggerProps}
          sentinelProps={sentinelProps.start}
          horizontal={horizontal}
        />
      ) : null}
      <InfiniteScroll.Feed
        aria-label="Posts"
        data-testid="feed"
        style={horizontal ? { display: 'flex' } : undefined}
        {...feedProps}
      >
        {props.prependBefore ? (
          <React.Fragment>
            <div role="presentation" style={{ display: 'contents' }}>
              {posts.slice(0, added)}
            </div>
            {posts.slice(added)}
          </React.Fragment>
        ) : (
          posts
        )}
      </InfiniteScroll.Feed>
      <Edge
        side="end"
        triggers={triggers}
        states={states}
        triggerProps={triggerProps}
        sentinelProps={sentinelProps.end}
        horizontal={horizontal}
      />
    </React.Fragment>
  )

  const boxStyle = horizontal
    ? { width: `${SCROLLER_SIZE}px`, overflow: 'auto', display: 'flex' }
    : { height: `${SCROLLER_SIZE}px`, overflow: 'auto' }

  return (
    <div dir={direction}>
      {outside ? (
        <button type="button" data-testid="before">
          Before
        </button>
      ) : null}
      <InfiniteScroll.Root
        data-testid="root"
        onLoadMore={source.load}
        hasMore={source.hasMore('end')}
        hasMoreStart={source.hasMore('start')}
        {...flagsOf(source)}
        {...(isJSDOM ? {} : { mode: 'manual' })}
        {...rootProps}
      >
        {scroller === 'none' ? (
          content
        ) : (
          <div
            data-testid="scroller"
            style={scroller === 'box' ? { ...boxStyle, ...scrollerStyle } : scrollerStyle}
          >
            {content}
          </div>
        )}
      </InfiniteScroll.Root>
      {outside ? (
        <button type="button" data-testid="after">
          After
        </button>
      ) : null}
    </div>
  )
}

/** `Posts` with automatic loads on, for the layout tests. */
export function AutoPosts(props: PostsProps) {
  return <Posts {...props} rootProps={{ mode: 'auto', ...props.rootProps }} />
}

/**
 * `Bare`: a Root with an end Sentinel and a Trigger around a plain list of links, with no Feed and
 * no Article.
 */
export function Bare(props: { source: Source; rootProps?: Record<string, any> }) {
  const { source, rootProps = {} } = props
  useSource(source)
  return (
    <InfiniteScroll.Root
      data-testid="root"
      onLoadMore={source.load}
      hasMore={source.hasMore('end')}
      {...flagsOf(source)}
      {...rootProps}
    >
      <ul data-testid="plain-list">
        {source.ids.map((id) => (
          <li key={id} data-testid={`link-${id}`}>
            <a href={`#post-${id}`}>{`Post ${id}`}</a>
          </li>
        ))}
      </ul>
      <InfiniteScroll.Sentinel data-testid="sentinel-end">
        <InfiniteScroll.Trigger data-testid="trigger-end">Load more</InfiniteScroll.Trigger>
      </InfiniteScroll.Sentinel>
    </InfiniteScroll.Root>
  )
}

/** A Feed that loads nothing: no side has more and it has no Sentinel. */
export function Static(props: { source: Source }) {
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <InfiniteScroll.Root data-testid="root" onLoadMore={props.source.load} hasMore={false}>
        <InfiniteScroll.Feed aria-label="Posts" data-testid="feed">
          {[1, 2, 3].map((id) => (
            <InfiniteScroll.Article key={id} data-testid={`post-${id}`} aria-label={`Post ${id}`}>
              {`Post ${id}`}
            </InfiniteScroll.Article>
          ))}
        </InfiniteScroll.Feed>
      </InfiniteScroll.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

/**
 * `Loose`: Loading, Error, End and a Trigger for each side outside any Sentinel, named by their own
 * `side` prop.
 */
export function Loose(props: { source: Source; rootProps?: Record<string, any> }) {
  const { source, rootProps = {} } = props
  useSource(source)
  return (
    <InfiniteScroll.Root
      data-testid="root"
      onLoadMore={source.load}
      hasMore={source.hasMore('end')}
      hasMoreStart={source.hasMore('start')}
      {...flagsOf(source)}
      {...rootProps}
    >
      <InfiniteScroll.Feed aria-label="Posts" data-testid="feed">
        {source.ids.map((id, index) => (
          <Post
            key={id}
            id={id}
            index={index}
            textarea={false}
            size={POST_SIZE}
            horizontal={false}
            extra={{}}
          />
        ))}
      </InfiniteScroll.Feed>
      {(['start', 'end'] as const).map((side) => (
        <React.Fragment key={side}>
          <InfiniteScroll.Loading side={side} data-testid={`loading-${side}`}>
            {`Loading ${side}`}
          </InfiniteScroll.Loading>
          <InfiniteScroll.Error side={side} data-testid={`error-${side}`}>
            {`Could not load ${side}`}
          </InfiniteScroll.Error>
          <InfiniteScroll.End side={side} data-testid={`end-${side}`}>
            {`No more ${side}`}
          </InfiniteScroll.End>
          <InfiniteScroll.Trigger side={side} data-testid={`trigger-${side}`}>
            {`Load ${side}`}
          </InfiniteScroll.Trigger>
        </React.Fragment>
      ))}
    </InfiniteScroll.Root>
  )
}

/**
 * `Nested`: an outer Feed of two Articles, the first holding an inner Root with a Feed of three
 * Articles that has nothing more to load. Test ids `outer-<n>` and `inner-<n>`.
 */
export function Nested(props: { source: Source }) {
  const { source } = props
  useSource(source)
  return (
    <InfiniteScroll.Root data-testid="root" onLoadMore={source.load} hasMore={false} mode="manual">
      <InfiniteScroll.Feed aria-label="Outer" data-testid="outer-feed">
        {[1, 2].map((n) => (
          <InfiniteScroll.Article
            key={n}
            index={n - 1}
            aria-label={`Outer ${n}`}
            data-testid={`outer-${n}`}
          >
            {n === 1 ? (
              <InfiniteScroll.Root hasMore={false} mode="manual" data-testid="inner-root">
                <InfiniteScroll.Feed aria-label="Inner" data-testid="inner-feed">
                  {[1, 2, 3].map((m) => (
                    <InfiniteScroll.Article
                      key={m}
                      index={m - 1}
                      aria-label={`Inner ${m}`}
                      data-testid={`inner-${m}`}
                    >
                      <button type="button" data-testid={`inner-button-${m}`}>
                        Reply
                      </button>
                    </InfiniteScroll.Article>
                  ))}
                </InfiniteScroll.Feed>
              </InfiniteScroll.Root>
            ) : (
              <p>Second</p>
            )}
          </InfiniteScroll.Article>
        ))}
      </InfiniteScroll.Feed>
    </InfiniteScroll.Root>
  )
}

export const VIRTUAL_POSTS = 1000
export const VIRTUAL_TOTAL = 10000

/**
 * `VirtualizedPosts`: the Virtualizer inside the Feed, scrolling in the box outside it
 * (`scrollElement={null}`), 100 px rows, each an Article with its `index`; `itemCount` is the
 * number of posts held and `totalCount` 10,000.
 */
export function VirtualizedPosts(props: {
  source: Source
  rootProps?: Record<string, any>
  virtualizerProps?: Record<string, any>
  feedProps?: Record<string, any>
  start?: boolean
}) {
  const { source, rootProps = {}, virtualizerProps = {}, feedProps = {}, start = false } = props
  useSource(source)
  return (
    <InfiniteScroll.Root
      data-testid="root"
      onLoadMore={source.load}
      hasMore={source.hasMore('end')}
      hasMoreStart={source.hasMore('start')}
      itemCount={source.ids.length}
      totalCount={VIRTUAL_TOTAL}
      {...flagsOf(source)}
      {...rootProps}
    >
      <div
        data-testid="scroller"
        style={{ height: `${SCROLLER_SIZE}px`, overflow: 'auto', overflowAnchor: 'none' }}
      >
        {start ? <Edge side="start" triggers={false} states={false} horizontal={false} /> : null}
        <InfiniteScroll.Feed aria-label="Posts" data-testid="feed" {...feedProps}>
          <Virtualizer
            data-testid="virtualizer"
            items={source.ids}
            getItemKey={(id: number) => id}
            itemHeight={POST_SIZE}
            itemAria="none"
            scrollElement={null}
            {...virtualizerProps}
          >
            {(id: number, index: number, rowProps: Record<string, any>) => (
              <InfiniteScroll.Article
                {...rowProps}
                index={index}
                aria-labelledby={`title-${id}`}
                data-testid={`post-${id}`}
              >
                <h3 id={`title-${id}`}>{`Post ${id}`}</h3>
                <button type="button" data-testid={`like-${id}`}>
                  Like
                </button>
              </InfiniteScroll.Article>
            )}
          </Virtualizer>
        </InfiniteScroll.Feed>
        <Edge side="end" triggers={false} states={false} horizontal={false} />
      </div>
    </InfiniteScroll.Root>
  )
}

/** `Misplaced`: the structures the development warnings name. */
export function Misplaced(props: {
  source: Source
  rootProps?: Record<string, any>
  feedChild?: boolean
  sentinelInFeed?: boolean
  endSentinelBefore?: boolean
  unlabeled?: boolean
  noEdge?: boolean
  unnamedTrigger?: boolean
  virtualizer?: 'no-count' | 'own-scroller'
}) {
  const {
    source,
    rootProps = {},
    feedChild,
    sentinelInFeed,
    endSentinelBefore,
    unlabeled,
    noEdge,
    unnamedTrigger,
    virtualizer,
  } = props
  useSource(source)
  return (
    <InfiniteScroll.Root
      data-testid="root"
      onLoadMore={source.load}
      hasMore={source.hasMore('end')}
      {...flagsOf(source)}
      {...rootProps}
    >
      <div data-testid="scroller" style={{ height: `${SCROLLER_SIZE}px`, overflow: 'auto' }}>
        {endSentinelBefore ? (
          <InfiniteScroll.Sentinel side="end" data-testid="sentinel-end" />
        ) : null}
        <InfiniteScroll.Feed aria-label="Posts" data-testid="feed">
          {virtualizer ? (
            <Virtualizer
              data-testid="virtualizer"
              items={source.ids}
              getItemKey={(id: number) => id}
              itemHeight={POST_SIZE}
              itemAria="none"
              {...(virtualizer === 'no-count' ? { scrollElement: null } : {})}
            >
              {(id: number, index: number, rowProps: Record<string, any>) => (
                <InfiniteScroll.Article
                  {...rowProps}
                  index={index}
                  aria-label={`Post ${id}`}
                  data-testid={`post-${id}`}
                >
                  {`Post ${id}`}
                </InfiniteScroll.Article>
              )}
            </Virtualizer>
          ) : (
            source.ids.map((id, index) => (
              <InfiniteScroll.Article
                key={id}
                index={index}
                {...(unlabeled ? {} : { 'aria-label': `Post ${id}` })}
                data-testid={`post-${id}`}
              >
                {`Post ${id}`}
              </InfiniteScroll.Article>
            ))
          )}
          {feedChild ? <p data-testid="stray">Stray</p> : null}
          {sentinelInFeed ? (
            <InfiniteScroll.Sentinel side="start" data-testid="sentinel-inside" />
          ) : null}
        </InfiniteScroll.Feed>
        {noEdge || endSentinelBefore ? null : (
          <InfiniteScroll.Sentinel data-testid="sentinel-end">
            <InfiniteScroll.Trigger data-testid="trigger-end">
              {unnamedTrigger ? null : 'Load more'}
            </InfiniteScroll.Trigger>
          </InfiniteScroll.Sentinel>
        )}
      </div>
    </InfiniteScroll.Root>
  )
}

// ---------------------------------------------------------------------------------------------
// Queries.

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const queryByTestId = (testId: string) => screen.queryByTestId(testId)
export const root = () => byTestId('root')
export const feed = () => byTestId('feed')
export const scroller = () => byTestId('scroller')
export const before = () => byTestId('before')
export const after = () => byTestId('after')
export const post = (id: number) => byTestId(`post-${id}`)
export const queryPost = (id: number) => queryByTestId(`post-${id}`)
export const like = (id: number) => byTestId(`like-${id}`)
export const sentinel = (side: Side = 'end') => byTestId(`sentinel-${side}`)
export const trigger = (side: Side = 'end') => byTestId(`trigger-${side}`)
export const queryTrigger = (side: Side = 'end') => queryByTestId(`trigger-${side}`)
export const loadingPart = (side: Side = 'end') => queryByTestId(`loading-${side}`)
export const errorPart = (side: Side = 'end') => queryByTestId(`error-${side}`)
export const endPart = (side: Side = 'end') => queryByTestId(`end-${side}`)

/** The Articles of the Feed, in document order. */
export const articles = (container: ParentNode = feed()) =>
  Array.from(container.querySelectorAll<HTMLElement>('article'))

/** The ids of the posts rendered, in document order. */
export const order = () =>
  articles().map((element) => Number(element.getAttribute('data-testid')!.slice('post-'.length)))

export const tabStops = () => articles().filter((element) => element.tabIndex === 0)

export const statusRegion = () => root().querySelector(':scope > [role="status"]') as HTMLElement

export const announced = () => (statusRegion().textContent ?? '').replace(/⁠/g, '')

export const activeElement = () => document.activeElement

/** Moves focus out of the widget, to the button before it. */
export async function leave() {
  await focus(before())
}

/** A press that works under fake timers, where user-event's own delays would never run. */
export async function pressTrigger(side: Side = 'end') {
  await focus(trigger(side))
  await act(async () => {
    fireEvent.click(trigger(side))
  })
}

export async function clickTrigger(user: any, side: Side = 'end') {
  await act(async () => {
    await user.click(trigger(side))
  })
}

/**
 * Records every text written into the status region, in order, without the repeat marker. Call
 * `stop()` to end the recording.
 */
export function watchStatus() {
  const messages: string[] = []
  const observer = new MutationObserver(() => {
    const text = announced()
    if (text !== '' && messages[messages.length - 1] !== text) {
      messages.push(text)
    }
  })
  observer.observe(statusRegion(), { childList: true, characterData: true, subtree: true })
  return {
    messages,
    async flush() {
      await settle()
    },
    stop() {
      observer.disconnect()
    },
  }
}

// ---------------------------------------------------------------------------------------------
// jsdom has no layout: a sentinel would read as touching the scroller's edge, and a fixture with an
// automatic Root would load at once.

const RECT_BY_TEST_ID: Record<string, Partial<DOMRect>> = {
  scroller: { top: 0, bottom: SCROLLER_SIZE, left: 0, right: SCROLLER_SIZE },
  'sentinel-end': { top: 5000, bottom: 5000, left: 0, right: SCROLLER_SIZE },
  'sentinel-start': { top: -5000, bottom: -5000, left: 0, right: SCROLLER_SIZE },
}

/** Puts the Sentinels far from the scroller's edges in jsdom; in a browser it does nothing. */
export function useFarSentinels() {
  if (!isJSDOM) {
    return
  }
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect(
      this: Element,
    ) {
      const fake = RECT_BY_TEST_ID[this.getAttribute('data-testid') ?? ''] ?? {}
      const top = fake.top ?? 0
      const bottom = fake.bottom ?? 0
      const left = fake.left ?? 0
      const right = fake.right ?? 0
      return {
        x: left,
        y: top,
        top,
        bottom,
        left,
        right,
        width: right - left,
        height: bottom - top,
        toJSON() {},
      } as DOMRect
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })
}

export interface ObserverRecord {
  callback: IntersectionObserverCallback
  options: IntersectionObserverInit | undefined
  observed: Set<Element>
  disconnected: boolean
}

/** Replaces `IntersectionObserver` by a recorder for the suite; jsdom has none. */
export function useObserverRecorder() {
  const records: ObserverRecord[] = []
  beforeEach(() => {
    records.length = 0
    class Recorder {
      readonly record: ObserverRecord

      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        this.record = { callback, options, observed: new Set(), disconnected: false }
        records.push(this.record)
      }

      observe(element: Element) {
        this.record.observed.add(element)
      }

      unobserve(element: Element) {
        this.record.observed.delete(element)
      }

      disconnect() {
        this.record.disconnected = true
        this.record.observed.clear()
      }

      takeRecords() {
        return []
      }
    }
    vi.stubGlobal('IntersectionObserver', Recorder)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  return {
    records,
    /** The observers that still watch an element. */
    live: () => records.filter((record) => !record.disconnected && record.observed.size > 0),
    watching: (element: Element) => records.some((record) => record.observed.has(element)),
  }
}
