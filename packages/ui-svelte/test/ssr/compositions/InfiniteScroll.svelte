<script lang="ts">
  import { InfiniteScroll } from '../../../src/infinite-scroll'

  const posts = ['First', 'Second', 'Third']
</script>

<InfiniteScroll.Root>
  <InfiniteScroll.Feed aria-label="Posts">
    {#each posts as post, index (post)}
      <InfiniteScroll.Article {index} aria-label={post}>{post}</InfiniteScroll.Article>
    {/each}
  </InfiniteScroll.Feed>
  <InfiniteScroll.Sentinel>
    <InfiniteScroll.Loading>Loading</InfiniteScroll.Loading>
    <InfiniteScroll.Error>Failed</InfiniteScroll.Error>
    <InfiniteScroll.End>End</InfiniteScroll.End>
    <InfiniteScroll.Trigger>Load more</InfiniteScroll.Trigger>
  </InfiniteScroll.Sentinel>
</InfiniteScroll.Root>
