import { Component, computed, signal } from '@angular/core'
import { InfiniteScroll } from '@hamur/ui-angular/infinite-scroll'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-angular/message-thread'
import type { MessageThreadRootActions } from '@hamur/ui-angular/message-thread'

interface Message {
  id: number
  author: string
  text: string
  date: number
}

const PAGE = 20
const PINNED = 45
const authors = ['Ada', 'Grace', 'Linus']
const lines = [
  'Pushed the fix, the build is running.',
  'Can you look at the failing test?',
  'It passes here. I will rerun it.',
  'Merged. Thanks for the quick review.',
]
const start = Date.UTC(2026, 2, 8, 9)

function makeMessages(from: number, to: number): Message[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const id = from + index
    return {
      id,
      author: authors[Math.floor(id / 3) % authors.length],
      text: id === PINNED ? 'Release notes are due on Friday.' : lines[id % lines.length],
      date: start + id * 47 * 60_000,
    }
  })
}

@Component({
  selector: 'message-thread-history-example',
  imports: [InfiniteScroll, MessageThread],
  template: `
    <div class="stack">
      <button type="button" class="button" (click)="showPinned()">Show the pinned message</button>
      <div
        hamurInfiniteScrollRoot
        [hasMore]="false"
        [hasMoreStart]="messages()[0].id > 1"
        [itemCount]="messages().length"
        [onLoadMore]="load"
      >
        <div
          hamurMessageThreadRoot
          class="thread-box"
          locale="en-US"
          timeZone="UTC"
          [actionsRef]="threadHandle"
        >
          <div hamurMessageThreadViewport class="thread-view" aria-label="Project history">
            <div hamurInfiniteScrollSentinel side="start" class="thread-edge">
              <div hamurInfiniteScrollLoading>Loading older messages…</div>
              <div hamurInfiniteScrollEnd>This is the start of the conversation.</div>
              <button hamurInfiniteScrollTrigger class="button">Load older messages</button>
            </div>
            <div hamurMessageThreadContent class="thread-content">
              @for (row of rows(); track row.key) {
                @if (row.type === 'date') {
                  <h3 hamurMessageThreadDateSeparator class="thread-day" [date]="row.date"></h3>
                } @else if (row.type === 'message') {
                  <article
                    hamurMessageThreadMessage
                    class="thread-message"
                    [messageId]="'' + row.message.id"
                    [groupStart]="row.groupStart"
                    [groupEnd]="row.groupEnd"
                  >
                    <span hamurMessageThreadAuthor class="thread-author">{{
                      row.message.author
                    }}</span>
                    <time
                      hamurMessageThreadTime
                      class="thread-time"
                      [date]="row.message.date"
                    ></time>
                    <div hamurMessageThreadBody class="thread-body">{{ row.message.text }}</div>
                  </article>
                }
              }
            </div>
          </div>
          <button hamurMessageThreadJumpToEnd class="button thread-jump"></button>
          <div hamurMessageThreadStatus></div>
        </div>
      </div>
      <p class="muted">{{ messages().length }} of 60 messages loaded</p>
    </div>
  `,
})
export default class Example {
  messages = signal(makeMessages(41, 60))
  threadHandle: { current: MessageThreadRootActions | null } = { current: null }
  rows = computed(() =>
    getMessageThreadRows(this.messages(), {
      getId: (message) => String(message.id),
      getAuthor: (message) => message.author,
      getDate: (message) => message.date,
      timeZone: 'UTC',
    }),
  )

  showPinned() {
    this.threadHandle.current?.scrollToMessage(String(PINNED), { focus: true })
  }

  load = async () => {
    const first = this.messages()[0].id
    const older = await new Promise<Message[]>((resolve) =>
      setTimeout(() => resolve(makeMessages(Math.max(1, first - PAGE), first - 1)), 400),
    )
    this.messages.update((current) => [...older, ...current])
  }
}
