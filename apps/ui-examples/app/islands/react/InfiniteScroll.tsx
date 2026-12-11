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
  return Array.from({ length: 10 }, (_, index) => {
    const id = offset + index + 1
    return { id, title: `Post ${id}`, body: topics[id % topics.length] }
  })
}

function fetchPosts(offset: number) {
  return new Promise<Post[]>((resolve) => setTimeout(() => resolve(makePosts(offset)), 400))
}

export default function InfiniteScrollExample() {
  const [posts, setPosts] = React.useState(() => makePosts(0))

  async function load() {
    const next = await fetchPosts(posts.length)
    setPosts((current) => [...current, ...next])
  }

  return (
    <div className="stack">
      <InfiniteScroll.Root
        className="infinite-scroll"
        hasMore={posts.length < 1000}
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
                aria-labelledby={`infinite-scroll-${post.id}`}
                {...play('Article')}
              >
                <h4 id={`infinite-scroll-${post.id}`} className="infinite-scroll-title">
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
          </InfiniteScroll.Sentinel>
        </div>
      </InfiniteScroll.Root>
      <p className="muted">{posts.length} posts loaded</p>
    </div>
  )
}
