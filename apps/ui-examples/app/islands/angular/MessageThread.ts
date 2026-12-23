import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-angular/message-thread'

interface Message {
  id: string
  author: string
  text: string
  date: number
  own?: boolean
  pending?: boolean
}

const at = (day: number, hour: number, minute: number) => Date.UTC(2026, 2, day, hour, minute)
const initial: Message[] = [
  { id: '1', author: 'Ada', text: 'The release branch is cut.', date: at(9, 17, 41) },
  { id: '2', author: 'Ada', text: 'I left the changelog for the morning.', date: at(9, 17, 42) },
  { id: '3', author: 'You', text: 'Thanks. I will write it.', date: at(9, 17, 50), own: true },
  { id: '4', author: 'Grace', text: 'The changelog reads well.', date: at(10, 9, 12) },
  { id: '5', author: 'Grace', text: 'One entry is missing: the upload step.', date: at(10, 9, 13) },
  { id: '6', author: 'Linus', text: 'I can add it after the build.', date: at(10, 9, 20) },
  { id: '7', author: 'Grace', text: 'No rush, we tag at noon.', date: at(10, 9, 22) },
  { id: '8', author: 'Linus', text: 'The build is green.', date: at(10, 9, 41) },
]
const answer = 'Added it under Uploads. Have one more look before we tag.'

@Component({
  selector: 'message-thread-example',
  imports: [MessageThread],
  template: `
    <div class="stack">
      <div hamurMessageThreadRoot class="thread-box" locale="en-US" timeZone="UTC">
        <div hamurMessageThreadViewport class="thread-view" aria-label="Release team">
          <div hamurMessageThreadContent class="thread-content">
            @for (row of rows(); track row.key) {
              @if (row.type === 'date') {
                <h3 hamurMessageThreadDateSeparator class="thread-day" [date]="row.date"></h3>
              } @else if (row.type === 'unread') {
                <div hamurMessageThreadUnreadMarker class="thread-new"></div>
              } @else {
                <article
                  hamurMessageThreadMessage
                  class="thread-message"
                  [messageId]="row.message.id"
                  [own]="row.message.own ?? false"
                  [pending]="row.message.pending ?? false"
                  [groupStart]="row.groupStart"
                  [groupEnd]="row.groupEnd"
                >
                  <span hamurMessageThreadAuthor class="thread-author">{{
                    row.message.author
                  }}</span>
                  <time hamurMessageThreadTime class="thread-time" [date]="row.message.date"></time>
                  <div hamurMessageThreadBody class="thread-body">{{ row.message.text }}</div>
                </article>
              }
            }
          </div>
        </div>
        <button hamurMessageThreadJumpToEnd class="button thread-jump"></button>
        <div hamurMessageThreadStatus></div>
      </div>
      <form class="row thread-composer" (submit)="send($event, input)">
        <input #input class="thread-input" aria-label="Message" />
        <button type="submit" class="button">Send</button>
      </form>
    </div>
  `,
})
export default class Example {
  messages = signal(initial)
  rows = computed(() =>
    getMessageThreadRows(this.messages(), {
      getId: (message) => message.id,
      getAuthor: (message) => message.author,
      getDate: (message) => message.date,
      timeZone: 'UTC',
      unreadId: '4',
    }),
  )
  private timers = new Set<ReturnType<typeof setInterval>>()
  private next = initial.length + 1

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval))
  }

  send(event: Event, input: HTMLInputElement) {
    event.preventDefault()
    const text = input.value.trim()
    if (!text) return
    const sent = String(this.next++)
    const reply = String(this.next++)
    const date = this.messages()[this.messages().length - 1].date + 60_000
    input.value = ''
    this.messages.update((current) => [
      ...current,
      { id: sent, author: 'You', text, date, own: true },
      { id: reply, author: 'Grace', text: '', date, pending: true },
    ])
    const words = answer.split(' ')
    let count = 0
    const timer = setInterval(() => {
      count += 1
      const done = count === words.length
      this.messages.update((current) =>
        current.map((message) =>
          message.id === reply
            ? { ...message, text: words.slice(0, count).join(' '), pending: !done }
            : message,
        ),
      )
      if (done) {
        clearInterval(timer)
        this.timers.delete(timer)
      }
    }, 120)
    this.timers.add(timer)
  }
}
