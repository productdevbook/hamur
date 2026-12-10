import { Component, signal } from '@angular/core'
import { InfiniteScroll } from '@hamur/ui-angular/infinite-scroll'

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

@Component({
  selector: 'infinite-scroll-manual-example',
  imports: [InfiniteScroll],
  template: `
    <div class="stack">
      <div
        hamurInfiniteScrollRoot
        class="infinite-scroll"
        mode="manual"
        [error]="error()"
        [hasMore]="posts().length < 20"
        [onLoadMore]="load"
      >
        <div class="infinite-scroll-scroller">
          <div hamurInfiniteScrollFeed class="infinite-scroll-feed" aria-label="Posts">
            @for (post of posts(); track post.id; let index = $index) {
              <article
                hamurInfiniteScrollArticle
                class="infinite-scroll-article"
                [index]="index"
                [attr.aria-labelledby]="'infinite-scroll-manual-' + post.id"
              >
                <h4 [id]="'infinite-scroll-manual-' + post.id" class="infinite-scroll-title">
                  {{ post.title }}
                </h4>
                <p class="infinite-scroll-body">{{ post.body }}</p>
              </article>
            }
          </div>
          <div hamurInfiniteScrollSentinel class="infinite-scroll-edge">
            <div hamurInfiniteScrollLoading class="infinite-scroll-status">Loading more posts…</div>
            <div hamurInfiniteScrollError class="infinite-scroll-status">
              The posts could not be loaded.
            </div>
            <div hamurInfiniteScrollEnd class="infinite-scroll-status">No more posts.</div>
            <button hamurInfiniteScrollTrigger class="button infinite-scroll-trigger">
              {{ error() ? 'Try again' : 'Load more' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  posts = signal(makePosts(0))
  error = signal(false)
  private failNext = true

  load = async () => {
    this.error.set(false)
    try {
      const next = await new Promise<Post[]>((resolve, reject) =>
        setTimeout(() => {
          if (this.failNext && this.posts().length === 5) {
            this.failNext = false
            reject(new Error('Network error'))
          } else resolve(makePosts(this.posts().length))
        }, 400),
      )
      this.posts.update((current) => [...current, ...next])
    } catch {
      this.error.set(true)
    }
  }
}
