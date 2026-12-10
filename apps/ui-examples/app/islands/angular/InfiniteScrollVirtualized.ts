import { Component, signal } from '@angular/core'
import { InfiniteScroll } from '@hamur/ui-angular/infinite-scroll'
import { Virtualizer, VirtualizerItem, VirtualizerRow } from '@hamur/ui-angular/virtualizer'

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
  return Array.from({ length: 50 }, (_, index) => {
    const id = offset + index + 1
    return { id, title: `Post ${id}`, body: topics[id % topics.length] }
  })
}

@Component({
  selector: 'infinite-scroll-virtualized-example',
  imports: [InfiniteScroll, Virtualizer, VirtualizerItem, VirtualizerRow],
  template: `
    <div class="stack">
      <div
        hamurInfiniteScrollRoot
        class="infinite-scroll"
        [hasMore]="posts().length < total"
        [itemCount]="posts().length"
        [totalCount]="total"
        [onLoadMore]="load"
      >
        <div class="infinite-scroll-scroller">
          <div hamurInfiniteScrollFeed class="infinite-scroll-feed" aria-label="Posts">
            <div
              hamurVirtualizer
              [items]="posts()"
              [getItemKey]="getKey"
              [itemHeight]="72"
              itemAria="none"
              [scrollElement]="null"
            >
              <ng-template hamurVirtualizerItem let-post let-index="index" let-props="props">
                <article
                  hamurInfiniteScrollArticle
                  [hamurVirtualizerRow]="props"
                  class="infinite-scroll-article infinite-scroll-fixed"
                  [index]="index"
                  [attr.aria-labelledby]="'infinite-scroll-virtual-' + post.id"
                >
                  <h4 [id]="'infinite-scroll-virtual-' + post.id" class="infinite-scroll-title">
                    {{ post.title }}
                  </h4>
                  <p class="infinite-scroll-body">{{ post.body }}</p>
                </article>
              </ng-template>
            </div>
          </div>
          <div hamurInfiniteScrollSentinel class="infinite-scroll-edge">
            <div hamurInfiniteScrollLoading class="infinite-scroll-status">Loading more posts…</div>
          </div>
        </div>
      </div>
      <p class="muted">{{ posts().length }} of 10,000 posts loaded</p>
    </div>
  `,
})
export default class Example {
  total = 10000
  posts = signal(makePosts(0))
  getKey = (post: Post) => post.id

  load = async () => {
    const next = await new Promise<Post[]>((resolve) =>
      setTimeout(() => resolve(makePosts(this.posts().length)), 300),
    )
    this.posts.update((current) => [...current, ...next])
  }
}
