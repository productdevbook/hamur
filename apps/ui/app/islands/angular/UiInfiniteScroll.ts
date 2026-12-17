import { Component, signal } from '@angular/core'
import {
  InfiniteScroll,
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollSentinel,
} from '@hamur/ui/angular/infinite-scroll/infinite-scroll'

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

@Component({
  selector: 'ui-infinite-scroll-demo',
  imports: [
    InfiniteScroll,
    InfiniteScrollArticle,
    InfiniteScrollEnd,
    InfiniteScrollFeed,
    InfiniteScrollLoading,
    InfiniteScrollSentinel,
  ],
  template: `
    <div
      uiInfiniteScroll
      class="w-full max-w-md"
      [hasMore]="posts().length < total"
      [onLoadMore]="load"
    >
      <div class="h-80 overflow-y-auto rounded-lg border p-3">
        <div uiInfiniteScrollFeed aria-label="Release notes">
          @for (post of posts(); track post.id; let index = $index) {
            <article
              uiInfiniteScrollArticle
              [index]="index"
              [attr.aria-labelledby]="'release-' + post.id"
            >
              <h3 [id]="'release-' + post.id" class="font-medium">{{ post.title }}</h3>
              <p class="text-muted-foreground">{{ post.body }}</p>
            </article>
          }
        </div>
        <div uiInfiniteScrollSentinel>
          <div uiInfiniteScrollLoading>Loading more releases</div>
          <div uiInfiniteScrollEnd>No more releases</div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly total = total
  readonly posts = signal(makePosts(0))

  readonly load = async () => {
    const next = await fetchPosts(this.posts().length)
    this.posts.update((current) => [...current, ...next])
  }
}
