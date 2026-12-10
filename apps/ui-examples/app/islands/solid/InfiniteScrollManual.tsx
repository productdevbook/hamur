import { createSignal, For } from 'solid-js'
import { InfiniteScroll } from '@hamur/ui-solid/infinite-scroll'
import { play } from './_play'

interface Post {
  id: number
  title: string
  body: string
}

const topics = [
  'The build now caches its dependencies between runs.',
  'A smaller bundle for the date picker, with the same API.',
  'Keyboard users can reach every control without a mouse.',
  'The release notes list what changed since the last tag.',
  'Dark mode follows the system setting unless it is overridden.',
]

function makePosts(offset: number): Post[] {
  return Array.from({ length: 5 }, (_, index) => {
    const id = offset + index + 1
    return { id, title: `Post ${id}`, body: topics[id % topics.length] }
  })
}

export default function InfiniteScrollManualExample() {
  const [posts, setPosts] = createSignal(makePosts(0))
  const [error, setError] = createSignal(false)
  let failNext = true

  async function load() {
    setError(false)
    try {
      const next = await new Promise<Post[]>((resolve, reject) =>
        setTimeout(() => {
          if (failNext && posts().length === 5) {
            failNext = false
            reject(new Error('Network error'))
          } else resolve(makePosts(posts().length))
        }, 400),
      )
      setPosts((current) => [...current, ...next])
    } catch {
      setError(true)
    }
  }

  return (
    <div class="stack">
      <InfiniteScroll.Root
        class="infinite-scroll"
        mode="manual"
        error={error()}
        hasMore={posts().length < 20}
        {...play('Root', { onLoadMore: load })}
      >
        <div class="infinite-scroll-scroller">
          <InfiniteScroll.Feed class="infinite-scroll-feed" aria-label="Posts" {...play('Feed')}>
            <For each={posts()} keyed={(post) => post.id}>
              {(post, index) => (
                <InfiniteScroll.Article
                  class="infinite-scroll-article"
                  index={index()}
                  aria-labelledby={`infinite-scroll-manual-${post().id}`}
                  {...play('Article')}
                >
                  <h4 id={`infinite-scroll-manual-${post().id}`} class="infinite-scroll-title">
                    {post().title}
                  </h4>
                  <p class="infinite-scroll-body">{post().body}</p>
                </InfiniteScroll.Article>
              )}
            </For>
          </InfiniteScroll.Feed>
          <InfiniteScroll.Sentinel class="infinite-scroll-edge" {...play('Sentinel')}>
            <InfiniteScroll.Loading class="infinite-scroll-status" {...play('Loading')}>
              Loading more posts…
            </InfiniteScroll.Loading>
            <InfiniteScroll.Error class="infinite-scroll-status" {...play('Error')}>
              The posts could not be loaded.
            </InfiniteScroll.Error>
            <InfiniteScroll.End class="infinite-scroll-status" {...play('End')}>
              No more posts.
            </InfiniteScroll.End>
            <InfiniteScroll.Trigger class="button infinite-scroll-trigger" {...play('Trigger')}>
              {error() ? 'Try again' : 'Load more'}
            </InfiniteScroll.Trigger>
          </InfiniteScroll.Sentinel>
        </div>
      </InfiniteScroll.Root>
    </div>
  )
}
