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
  selector: 'infinite-scroll-end-example',
  imports: [InfiniteScroll],
  template: `
    <div class="stack">
      <div
        hamurInfiniteScrollRoot
        class="infinite-scroll"
        [hasMore]="posts().length < total"
        [totalCount]="total"
        [onLoadMore]="load"
      >
        <div class="infinite-scroll-scroller">
          <div hamurInfiniteScrollFeed class="infinite-scroll-feed" aria-label="Posts">
            @for (post of posts(); track post.id; let index = $index) {
              <article
                hamurInfiniteScrollArticle
                class="infinite-scroll-article"
                [index]="index"
                [attr.aria-labelledby]="'infinite-scroll-end-' + post.id"
              >
                <h4 [id]="'infinite-scroll-end-' + post.id" class="infinite-scroll-title">
                  {{ post.title }}
                </h4>
                <p class="infinite-scroll-body">{{ post.body }}</p>
              </article>
            }
          </div>
          <div hamurInfiniteScrollSentinel class="infinite-scroll-edge">
            <div hamurInfiniteScrollLoading class="infinite-scroll-status">Loading more posts…</div>
            <div hamurInfiniteScrollEnd class="infinite-scroll-status">
              You have seen all {{ total }} posts.
            </div>
          </div>
        </div>
      </div>
      <p class="muted">{{ posts().length }} of {{ total }} posts loaded</p>
    </div>
  `,
})
export default class Example {
  total = 25
  posts = signal(makePosts(0))

  load = async () => {
    const next = await new Promise<Post[]>((resolve) =>
      setTimeout(() => resolve(makePosts(this.posts().length)), 300),
    )
    this.posts.update((current) => [...current, ...next])
  }
}
