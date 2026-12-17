<script lang="ts">
  import {
    InfiniteScroll,
    InfiniteScrollArticle,
    InfiniteScrollEnd,
    InfiniteScrollError,
    InfiniteScrollFeed,
    InfiniteScrollLoading,
    InfiniteScrollSentinel,
    InfiniteScrollTrigger,
  } from '../../../svelte/infinite-scroll'

  let {
    state,
    posts,
    onLoadMore,
  }: {
    state: 'idle' | 'loading' | 'error' | 'end'
    posts: string[]
    onLoadMore?: () => void
  } = $props()
</script>

<InfiniteScroll
  mode="manual"
  hasMore={state !== 'end'}
  loading={state === 'loading'}
  error={state === 'error'}
  {onLoadMore}
>
  <InfiniteScrollFeed aria-label="Posts">
    {#each posts as post, index (post)}
      <InfiniteScrollArticle {index} aria-labelledby={`post-${index}`}>
        <h3 id={`post-${index}`}>{post}</h3>
      </InfiniteScrollArticle>
    {/each}
  </InfiniteScrollFeed>
  <InfiniteScrollSentinel>
    <InfiniteScrollTrigger>Load more</InfiniteScrollTrigger>
    <InfiniteScrollLoading>Loading more posts</InfiniteScrollLoading>
    <InfiniteScrollError>Could not load more posts</InfiniteScrollError>
    <InfiniteScrollEnd>No more posts</InfiniteScrollEnd>
  </InfiniteScrollSentinel>
</InfiniteScroll>
