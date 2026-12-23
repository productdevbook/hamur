import { Component, DestroyRef, inject, signal } from '@angular/core'
import {
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogRoot,
  LogStatus,
  LogViewport,
} from '@hamur/ui-angular/log'
import type { LogRootActions } from '@hamur/ui-angular/log'

interface Message {
  id: number
  author: string
  text: string
  own?: boolean
  pending?: boolean
}

const HISTORY = 20
const earlier = [
  'The preview is up.',
  'I will check it after lunch.',
  'The upload test failed once, then passed.',
  'I opened an issue for it.',
]
const reply = 'Looks good. I read the diff and left two small comments on the upload step.'
const older = (first: number, last: number): Message[] =>
  Array.from({ length: last - first + 1 }, (_, index) => ({
    id: first + index,
    author: 'Grace',
    text: earlier[(first + index) % earlier.length],
  }))
const initial: Message[] = [
  { id: HISTORY + 1, author: 'Grace', text: 'Did the nightly build pass?' },
  { id: HISTORY + 2, author: 'You', text: 'Yes, all green.', own: true },
]

@Component({
  selector: 'log-chat-example',
  imports: [LogRoot, LogViewport, LogContent, LogItem, LogJumpToEnd, LogStatus],
  template: `
    <div class="stack">
      <button
        type="button"
        class="button"
        [attr.aria-disabled]="messages()[0].id === 1"
        (click)="loadEarlier()"
      >
        Load earlier messages
      </button>
      <div hamurLogRoot class="log-box" [actionsRef]="logActions">
        <div hamurLogViewport class="log-viewport log-chat" aria-label="Conversation">
          <div hamurLogContent class="log-messages">
            @for (message of messages(); track message.id) {
              <div
                hamurLogItem
                class="log-message"
                [attr.data-own]="message.own ? '' : null"
                [pending]="message.pending ?? false"
                [announce]="!message.own"
              >
                <span class="log-author">{{ message.author }}</span>
                <span>{{ message.text }}</span>
              </div>
            }
          </div>
        </div>
        <button hamurLogJumpToEnd class="button log-jump"></button>
        <div hamurLogStatus></div>
      </div>
      <form class="row log-composer" (submit)="send($event, input)">
        <input #input class="log-input" aria-label="Message" />
        <button type="submit" class="button">Send</button>
      </form>
    </div>
  `,
})
export default class Example {
  messages = signal(initial)
  logActions: { current: LogRootActions | null } = { current: null }
  private timers = new Set<ReturnType<typeof setInterval>>()
  private next = HISTORY + 3

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval))
  }

  loadEarlier() {
    const current = this.messages()
    const first = current[0].id
    if (first > 1) this.messages.set([...older(Math.max(1, first - 5), first - 1), ...current])
  }

  send(event: Event, input: HTMLInputElement) {
    event.preventDefault()
    const text = input.value.trim()
    if (!text) return
    const sent = this.next++
    const answer = this.next++
    input.value = ''
    this.messages.update((current) => [
      ...current,
      { id: sent, author: 'You', text, own: true },
      { id: answer, author: 'Grace', text: '', pending: true },
    ])
    this.logActions.current?.scrollToEnd()
    const words = reply.split(' ')
    let count = 0
    const timer = setInterval(() => {
      count += 1
      const done = count === words.length
      this.messages.update((current) =>
        current.map((message) =>
          message.id === answer
            ? { ...message, text: words.slice(0, count).join(' '), pending: !done }
            : message,
        ),
      )
      if (done) {
        clearInterval(timer)
        this.timers.delete(timer)
      }
    }, 80)
    this.timers.add(timer)
  }
}
