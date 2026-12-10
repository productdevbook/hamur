import { afterNextRender, Component, ElementRef, signal, viewChild } from '@angular/core'
import { InfiniteScroll } from '@hamur/ui-angular/infinite-scroll'

interface Message {
  id: number
  author: string
  text: string
}

const authors = ['Ada', 'Grace', 'Linus']
const lines = [
  'Pushed the fix, the build is running.',
  'Can you look at the failing test?',
  'It passes here. I will rerun it.',
  'Merged. Thanks for the quick review.',
]

function makeMessages(from: number, to: number): Message[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const id = from + index
    return { id, author: authors[id % authors.length], text: lines[id % lines.length] }
  })
}

@Component({
  selector: 'infinite-scroll-start-example',
  imports: [InfiniteScroll],
  template: `
    <div class="stack">
      <div
        hamurInfiniteScrollRoot
        class="infinite-scroll"
        [hasMore]="false"
        [hasMoreStart]="messages()[0].id > 1"
        [onLoadMore]="load"
      >
        <div #scroller class="infinite-scroll-scroller">
          <div hamurInfiniteScrollSentinel side="start" class="infinite-scroll-edge">
            <div hamurInfiniteScrollLoading class="infinite-scroll-status">
              Loading older messages…
            </div>
            <div hamurInfiniteScrollEnd class="infinite-scroll-status">
              This is the start of the conversation.
            </div>
          </div>
          <div hamurInfiniteScrollFeed class="infinite-scroll-feed" aria-label="Messages">
            @for (message of messages(); track message.id; let index = $index) {
              <article
                hamurInfiniteScrollArticle
                class="infinite-scroll-article"
                [index]="index"
                [attr.aria-labelledby]="'infinite-scroll-start-' + message.id"
              >
                <h4 [id]="'infinite-scroll-start-' + message.id" class="infinite-scroll-title">
                  {{ message.author }} · #{{ message.id }}
                </h4>
                <p class="infinite-scroll-body">{{ message.text }}</p>
              </article>
            }
          </div>
        </div>
      </div>
      <p class="muted">{{ messages().length }} of 40 messages loaded</p>
    </div>
  `,
})
export default class Example {
  messages = signal(makeMessages(31, 40))
  private scroller = viewChild<ElementRef<HTMLElement>>('scroller')

  constructor() {
    afterNextRender(() => {
      const element = this.scroller()?.nativeElement
      if (element) element.scrollTop = element.scrollHeight
    })
  }

  load = async () => {
    const first = this.messages()[0].id
    const older = await new Promise<Message[]>((resolve) =>
      setTimeout(() => resolve(makeMessages(Math.max(1, first - 10), first - 1)), 400),
    )
    this.messages.update((current) => [...older, ...current])
  }
}
