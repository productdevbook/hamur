import { h } from 'vue'
import { afterEach, describe, it, vi } from 'vitest'
import * as styles from '../../styles/infinite-scroll.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import {
  InfiniteScroll,
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
} from '../../vue/infinite-scroll'
import {
  expectInfiniteScroll,
  expectTriggerLoads,
  posts,
  type InfiniteScrollState,
} from '../infinite-scroll-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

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

function example(state: InfiniteScrollState, onLoadMore?: () => void) {
  return h(
    InfiniteScroll,
    {
      mode: 'manual',
      hasMore: state !== 'end',
      loading: state === 'loading',
      error: state === 'error',
      onLoadMore,
    },
    () => [
      h(InfiniteScrollFeed, { 'aria-label': 'Posts' }, () =>
        posts.map((post, index) =>
          h(InfiniteScrollArticle, { key: post, index, 'aria-labelledby': `post-${index}` }, () =>
            h('h3', { id: `post-${index}` }, post),
          ),
        ),
      ),
      h(InfiniteScrollSentinel, null, () => [
        h(InfiniteScrollTrigger, null, () => 'Load more'),
        h(InfiniteScrollLoading, null, () => 'Loading more posts'),
        h(InfiniteScrollError, null, () => 'Could not load more posts'),
        h(InfiniteScrollEnd, null, () => 'No more posts'),
      ]),
    ],
  )
}

describe('InfiniteScroll', () => {
  it.each<{ state: InfiniteScrollState }>([
    { state: 'idle' },
    { state: 'loading' },
    { state: 'error' },
    { state: 'end' },
  ])('renders the feed and, for $state, only the part that state shows', async ({ state }) => {
    await render(() => example(state))
    await expectInfiniteScroll(state, classNames)
  })

  it('asks for the next page when the Trigger is pressed', async () => {
    const onLoadMore = vi.fn()
    await render(() => example('idle', onLoadMore))
    await expectTriggerLoads(onLoadMore)
  })
})
