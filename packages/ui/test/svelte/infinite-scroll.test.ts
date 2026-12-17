import { afterEach, describe, it, vi } from 'vitest'
import * as styles from '../../styles/infinite-scroll.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectInfiniteScroll,
  expectTriggerLoads,
  posts,
  type InfiniteScrollState,
} from '../infinite-scroll-fixture.ts'
import InfiniteScrollFixture from './fixtures/InfiniteScrollFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

describe('InfiniteScroll', () => {
  it.each<{ state: InfiniteScrollState }>([
    { state: 'idle' },
    { state: 'loading' },
    { state: 'error' },
    { state: 'end' },
  ])('renders the feed and, for $state, only the part that state shows', async ({ state }) => {
    await mount(InfiniteScrollFixture, { state, posts })
    await expectInfiniteScroll(state, classNames)
  })

  it('asks for the next page when the Trigger is pressed', async () => {
    const onLoadMore = vi.fn()
    await mount(InfiniteScrollFixture, { state: 'idle' as const, posts, onLoadMore })
    await expectTriggerLoads(onLoadMore, interact)
  })
})
