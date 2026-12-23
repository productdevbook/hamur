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
import {
  ReasoningDisclosurePanel,
  ReasoningDisclosureRoot,
  ReasoningDisclosureTime,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureViewport,
} from '@hamur/ui-angular/reasoning-disclosure'

interface Message {
  id: number
  text: string
  own?: boolean
  pending?: boolean
  status?: 'running' | 'done'
  steps?: string[]
  duration?: number
}

const looked = [
  'Opening the upload test.',
  'It waits 500 ms for the server to answer.',
  'On the slow runner the answer takes longer.',
]
const reply = 'It depends on a fixed delay. Waiting for the response fixes it.'
const initial: Message[] = [
  { id: 1, text: 'Why is the upload test flaky?', own: true },
  { id: 2, text: reply, status: 'done', steps: looked, duration: 8000 },
]
const next = (message: Message): Message => {
  const steps = message.steps ?? []
  if (steps.length < looked.length) return { ...message, steps: looked.slice(0, steps.length + 1) }
  const words = reply.split(' ')
  const count = message.text ? message.text.split(' ').length + 1 : 1
  return {
    ...message,
    status: 'done',
    text: words.slice(0, count).join(' '),
    pending: count < words.length,
  }
}

@Component({
  selector: 'reasoning-disclosure-chat-example',
  imports: [
    LogRoot,
    LogViewport,
    LogContent,
    LogItem,
    LogJumpToEnd,
    LogStatus,
    ReasoningDisclosureRoot,
    ReasoningDisclosureTrigger,
    ReasoningDisclosureTime,
    ReasoningDisclosurePanel,
    ReasoningDisclosureViewport,
  ],
  template: `
    <div class="stack">
      <div hamurLogRoot class="reasoning-log" [actionsRef]="logActions">
        <div hamurLogViewport class="reasoning-thread" aria-label="Conversation">
          <div hamurLogContent class="reasoning-messages">
            @for (message of messages(); track message.id) {
              <div
                hamurLogItem
                class="reasoning-message"
                [attr.data-own]="message.own ? '' : null"
                [pending]="message.pending ?? false"
                [announce]="!message.own"
              >
                @if (message.status) {
                  <div
                    hamurReasoningDisclosureRoot
                    class="reasoning-box"
                    [status]="message.status"
                    [duration]="message.duration"
                  >
                    <button hamurReasoningDisclosureTrigger class="reasoning-trigger">
                      <span class="reasoning-label">
                        {{ message.status === 'running' ? 'Searching the tests' : 'Searched for' }}
                      </span>
                      <span hamurReasoningDisclosureTime class="reasoning-time"></span>
                    </button>
                    <div
                      hamurReasoningDisclosurePanel
                      class="reasoning-panel"
                      [hiddenUntilFound]="true"
                    >
                      <div hamurReasoningDisclosureViewport class="reasoning-viewport">
                        @for (step of message.steps; track step) {
                          <p class="reasoning-step">{{ step }}</p>
                        }
                      </div>
                    </div>
                  </div>
                }
                <span>{{ message.text }}</span>
              </div>
            }
          </div>
        </div>
        <button hamurLogJumpToEnd class="button reasoning-jump"></button>
        <div hamurLogStatus></div>
      </div>
      <form class="row reasoning-composer" (submit)="send($event, input)">
        <input #input class="reasoning-input" aria-label="Message" />
        <button type="submit" class="button">Send</button>
      </form>
    </div>
  `,
})
export default class Example {
  messages = signal(initial)
  logActions: { current: LogRootActions | null } = { current: null }
  private timers = new Set<ReturnType<typeof setInterval>>()
  private count = initial.length

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval))
  }

  send(event: Event, input: HTMLInputElement) {
    event.preventDefault()
    const text = input.value.trim()
    if (!text) return
    const sent = ++this.count
    const id = ++this.count
    let answer: Message = { id, text: '', status: 'running', steps: [], pending: true }
    input.value = ''
    this.messages.update((current) => [...current, { id: sent, text, own: true }, answer])
    this.logActions.current?.scrollToEnd()
    const timer = setInterval(() => {
      answer = next(answer)
      this.messages.update((current) =>
        current.map((message) => (message.id === id ? answer : message)),
      )
      if (!answer.pending) {
        clearInterval(timer)
        this.timers.delete(timer)
      }
    }, 300)
    this.timers.add(timer)
  }
}
