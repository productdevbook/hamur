import * as React from 'react'
import { InfiniteScroll } from '@hamur/ui-react/infinite-scroll'
import { play } from '../play'

interface Post {
  id: number
  title: string
  body: string
}

const TOTAL = 25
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

export default function InfiniteScrollEndExample() {
  const [posts, setPosts] = React.useState(() => makePosts(0))

  async function load() {
    const next = await new Promise<Post[]>((resolve) =>
      setTimeout(() => resolve(makePosts(posts.length)), 300),
    )
    setPosts((current) => [...current, ...next])
  }

  return (
    <div className="stack">
      <InfiniteScroll.Root
        className="infinite-scroll"
        hasMore={posts.length < TOTAL}
        totalCount={TOTAL}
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
                aria-labelledby={`infinite-scroll-end-${post.id}`}
                {...play('Article')}
              >
                <h4 id={`infinite-scroll-end-${post.id}`} className="infinite-scroll-title">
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
            <InfiniteScroll.End className="infinite-scroll-status" {...play('End')}>
              You have seen all {TOTAL} posts.
            </InfiniteScroll.End>
          </InfiniteScroll.Sentinel>
        </div>
      </InfiniteScroll.Root>
      <p className="muted">
        {posts.length} of {TOTAL} posts loaded
      </p>
    </div>
  )
}
