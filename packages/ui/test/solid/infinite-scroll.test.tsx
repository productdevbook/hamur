import { For } from 'solid-js'
import { afterEach, describe, it, vi } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import {
  InfiniteScroll,
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
} from '../../solid/infinite-scroll.tsx'
import * as styles from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectInfiniteScroll,
  expectTriggerLoads,
  posts,
  type InfiniteScrollState,
} from '../infinite-scroll-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: styles.infiniteScrollClassName,
  feed: styles.infiniteScrollFeedClassName,
  article: styles.infiniteScrollArticleClassName,
  sentinel: styles.infiniteScrollSentinelClassName,
  trigger: cn(
    buttonVariants({ variant: 'outline', size: 'sm' }),
    styles.infiniteScrollTriggerClassName,
  ),
  loading: styles.infiniteScrollLoadingClassName,
  loadingIcon: styles.infiniteScrollLoadingIconClassName,
  error: styles.infiniteScrollErrorClassName,
  errorIcon: styles.infiniteScrollErrorIconClassName,
  end: styles.infiniteScrollEndClassName,
}

function Example(props: { state: InfiniteScrollState; onLoadMore?: () => void }) {
  return (
    <InfiniteScroll
      mode="manual"
      hasMore={props.state !== 'end'}
      loading={props.state === 'loading'}
      error={props.state === 'error'}
      onLoadMore={props.onLoadMore}
    >
      <InfiniteScrollFeed aria-label="Posts">
        <For each={posts} keyed={(post) => post}>
          {(post, index) => (
            <InfiniteScrollArticle index={index()} aria-labelledby={`post-${index()}`}>
              <h3 id={`post-${index()}`}>{post()}</h3>
            </InfiniteScrollArticle>
          )}
        </For>
      </InfiniteScrollFeed>
      <InfiniteScrollSentinel>
        <InfiniteScrollTrigger>Load more</InfiniteScrollTrigger>
        <InfiniteScrollLoading>Loading more posts</InfiniteScrollLoading>
        <InfiniteScrollError>Could not load more posts</InfiniteScrollError>
        <InfiniteScrollEnd>No more posts</InfiniteScrollEnd>
      </InfiniteScrollSentinel>
    </InfiniteScroll>
  )
}

describe('InfiniteScroll', () => {
  it.each<{ state: InfiniteScrollState }>([
    { state: 'idle' },
    { state: 'loading' },
    { state: 'error' },
    { state: 'end' },
  ])('renders the feed and, for $state, only the part that state shows', async ({ state }) => {
    await render(() => <Example state={state} />)
    await expectInfiniteScroll(state, classNames)
  })

  it('asks for the next page when the Trigger is pressed', async () => {
    const onLoadMore = vi.fn()
    await render(() => <Example state="idle" onLoadMore={onLoadMore} />)
    await expectTriggerLoads(onLoadMore, interact)
  })
})
