import '@angular/compiler'
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, it, vi } from 'vitest'
import {
  InfiniteScroll,
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
} from '../../angular/infinite-scroll/infinite-scroll.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectInfiniteScroll,
  expectTriggerLoads,
  posts,
  type InfiniteScrollState,
} from '../infinite-scroll-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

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

const imports = [
  InfiniteScroll,
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
]

const onLoadMore = vi.fn()
let count = 0

function example(state: InfiniteScrollState): Type<unknown> {
  return Component({
    selector: `infinite-scroll-${state}-${++count}`,
    imports,
    template: `
      <div
        uiInfiniteScroll
        mode="manual"
        [hasMore]="${state !== 'end'}"
        [loading]="${state === 'loading'}"
        [error]="${state === 'error'}"
        [onLoadMore]="onLoadMore"
      >
        <div uiInfiniteScrollFeed aria-label="Posts">
          @for (post of posts; track post; let index = $index) {
            <article uiInfiniteScrollArticle [index]="index" [attr.aria-labelledby]="'post-' + index">
              <h3 [id]="'post-' + index">{{ post }}</h3>
            </article>
          }
        </div>
        <div uiInfiniteScrollSentinel>
          <button uiInfiniteScrollTrigger>Load more</button>
          <div uiInfiniteScrollLoading>Loading more posts</div>
          <div uiInfiniteScrollError>Could not load more posts</div>
          <div uiInfiniteScrollEnd>No more posts</div>
        </div>
      </div>
    `,
  })(
    class {
      readonly posts = posts
      readonly onLoadMore = onLoadMore
    },
  ) as Type<unknown>
}

describe('InfiniteScroll', () => {
  it.each<{ state: InfiniteScrollState }>([
    { state: 'idle' },
    { state: 'loading' },
    { state: 'error' },
    { state: 'end' },
  ])('renders the feed and, for $state, only the part that state shows', async ({ state }) => {
    await render(example(state))
    await expectInfiniteScroll(state, classNames)
  })

  it('asks for the next page when the Trigger is pressed', async () => {
    onLoadMore.mockClear()
    await render(example('idle'))
    await expectTriggerLoads(onLoadMore, async (action) => {
      action()
      await flush()
    })
  })
})
