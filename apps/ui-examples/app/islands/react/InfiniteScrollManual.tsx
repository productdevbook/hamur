import * as React from 'react'
import { InfiniteScroll } from '@hamur/ui-react/infinite-scroll'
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
  const [posts, setPosts] = React.useState(() => makePosts(0))
  const [error, setError] = React.useState(false)
  const failNext = React.useRef(true)

  async function load() {
    setError(false)
    try {
      const next = await new Promise<Post[]>((resolve, reject) =>
        setTimeout(() => {
          if (failNext.current && posts.length === 5) {
            failNext.current = false
            reject(new Error('Network error'))
          } else resolve(makePosts(posts.length))
        }, 400),
      )
      setPosts((current) => [...current, ...next])
    } catch {
      setError(true)
    }
  }

  return (
    <div className="stack">
      <InfiniteScroll.Root
        className="infinite-scroll"
        mode="manual"
        error={error}
        hasMore={posts.length < 20}
        {...play('Root', { onLoadMore: load })}
      >
        <div className="infinite-scroll-scroller">
          <InfiniteScroll.Feed
            className="infinite-scroll-feed"
            aria-label="Posts"
            {...play('Feed')}
          >
            {posts.map((post, index) => (
              <InfiniteScroll.Article
                key={post.id}
                className="infinite-scroll-article"
                index={index}
                aria-labelledby={`infinite-scroll-manual-${post.id}`}
                {...play('Article')}
              >
                <h4 id={`infinite-scroll-manual-${post.id}`} className="infinite-scroll-title">
                  {post.title}
                </h4>
                <p className="infinite-scroll-body">{post.body}</p>
              </InfiniteScroll.Article>
            ))}
          </InfiniteScroll.Feed>
          <InfiniteScroll.Sentinel className="infinite-scroll-edge" {...play('Sentinel')}>
            <InfiniteScroll.Loading className="infinite-scroll-status" {...play('Loading')}>
              Loading more posts…
            </InfiniteScroll.Loading>
            <InfiniteScroll.Error className="infinite-scroll-status" {...play('Error')}>
              The posts could not be loaded.
            </InfiniteScroll.Error>
            <InfiniteScroll.End className="infinite-scroll-status" {...play('End')}>
              No more posts.
            </InfiniteScroll.End>
            <InfiniteScroll.Trigger className="button infinite-scroll-trigger" {...play('Trigger')}>
              {error ? 'Try again' : 'Load more'}
            </InfiniteScroll.Trigger>
          </InfiniteScroll.Sentinel>
        </div>
      </InfiniteScroll.Root>
    </div>
  )
}
