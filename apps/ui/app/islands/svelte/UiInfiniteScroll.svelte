<script lang="ts">
  import {
    InfiniteScroll,
    InfiniteScrollArticle,
    InfiniteScrollEnd,
    InfiniteScrollFeed,
    InfiniteScrollLoading,
    InfiniteScrollSentinel,
  } from '@hamur/ui/svelte/infinite-scroll/index.js'

  interface Post {
    id: number
    title: string
    body: string
  }
  
  const total = 32
  
  const notes = [
    'The build caches its dependencies between runs.',
    'A smaller bundle for the date picker, with the same API.',
    'Keyboard users reach every control without a mouse.',
    'The release notes list what changed since the last tag.',
    'Dark mode follows the system setting unless it is overridden.',
  ]
  
  function makePosts(offset: number): Post[] {
    return Array.from({ length: 8 }, (_, index) => {
      const id = offset + index + 1
      return { id, title: `Release 0.${id}.0`, body: notes[id % notes.length] }
    })
  }
  
  function fetchPosts(offset: number) {
    return new Promise<Post[]>((resolve) => setTimeout(() => resolve(makePosts(offset)), 600))
  }
  
  let posts = $state(makePosts(0))

  async function load() {
    const next = await fetchPosts(posts.length)
    posts = [...posts, ...next]
  }
</script>

<InfiniteScroll class="w-full max-w-md" hasMore={posts.length < total} onLoadMore={load}>
  <div class="h-80 overflow-y-auto rounded-lg border p-3">
    <InfiniteScrollFeed aria-label="Release notes">
      {#each posts as post, index (post.id)}
        <InfiniteScrollArticle {index} aria-labelledby={`release-${post.id}`}>
          <h3 id={`release-${post.id}`} class="font-medium">{post.title}</h3>
          <p class="text-muted-foreground">{post.body}</p>
        </InfiniteScrollArticle>
      {/each}
    </InfiniteScrollFeed>
    <InfiniteScrollSentinel>
      <InfiniteScrollLoading>Loading more releases</InfiniteScrollLoading>
      <InfiniteScrollEnd>No more releases</InfiniteScrollEnd>
    </InfiniteScrollSentinel>
  </div>
</InfiniteScroll>
