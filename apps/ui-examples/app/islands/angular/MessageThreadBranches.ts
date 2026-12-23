import { Component, DestroyRef, inject, signal } from '@angular/core'
import { MessageThread } from '@hamur/ui-angular/message-thread'

const question = 'How should we release the upload step?'
const initial = [
  'Ship it behind a flag, then turn it on for the team first and watch the error rate for a day.',
  'Release it in two parts: the new endpoint first, the form a week later.',
]
const next = 'Run both paths for a week and compare the results before the old one is removed.'
const asked = Date.UTC(2026, 2, 10, 9, 30)

@Component({
  selector: 'message-thread-branches-example',
  imports: [MessageThread],
  template: `
    <div hamurMessageThreadRoot class="thread-box" locale="en-US" timeZone="UTC">
      <div hamurMessageThreadViewport class="thread-view" aria-label="Assistant">
        <div hamurMessageThreadContent class="thread-content">
          <article hamurMessageThreadMessage class="thread-message" messageId="question" own>
            <span hamurMessageThreadAuthor class="thread-author">You</span>
            <time hamurMessageThreadTime class="thread-time" [date]="asked"></time>
            <div hamurMessageThreadBody class="thread-body">{{ question }}</div>
          </article>
          <article
            hamurMessageThreadMessage
            class="thread-message"
            messageId="answer"
            [pending]="writing() === branch()"
          >
            <span hamurMessageThreadAuthor class="thread-author">Assistant</span>
            <time hamurMessageThreadTime class="thread-time" [date]="asked"></time>
            <div hamurMessageThreadBody class="thread-body">{{ answers()[branch()] }}</div>
            <div class="thread-actions">
              <div
                hamurMessageThreadBranches
                class="thread-branches"
                [branch]="branch()"
                [branchCount]="answers().length"
                (branchChange)="branch.set($event.branch)"
              >
                <button hamurMessageThreadBranchPrevious class="thread-step">‹</button>
                <span hamurMessageThreadBranchCount></span>
                <button hamurMessageThreadBranchNext class="thread-step">›</button>
              </div>
              <button
                type="button"
                class="button"
                [attr.aria-disabled]="writing() !== null"
                (click)="regenerate()"
              >
                Regenerate
              </button>
            </div>
          </article>
        </div>
      </div>
      <button hamurMessageThreadJumpToEnd class="button thread-jump"></button>
      <div hamurMessageThreadStatus></div>
    </div>
  `,
})
export default class Example {
  question = question
  asked = asked
  answers = signal(initial)
  branch = signal(1)
  writing = signal<number | null>(null)
  private timer: ReturnType<typeof setInterval> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer))
  }

  regenerate() {
    if (this.writing() !== null) return
    const index = this.answers().length
    this.answers.update((current) => [...current, ''])
    this.branch.set(index)
    this.writing.set(index)
    const words = next.split(' ')
    let count = 0
    this.timer = setInterval(() => {
      count += 1
      this.answers.update((current) =>
        current.map((text, at) => (at === index ? words.slice(0, count).join(' ') : text)),
      )
      if (count === words.length) {
        clearInterval(this.timer)
        this.writing.set(null)
      }
    }, 120)
  }
}
