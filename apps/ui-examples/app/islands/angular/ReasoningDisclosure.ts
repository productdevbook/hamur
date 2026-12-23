import { Component, DestroyRef, inject, signal } from '@angular/core'
import {
  ReasoningDisclosurePanel,
  ReasoningDisclosureRoot,
  ReasoningDisclosureStatus,
  ReasoningDisclosureTime,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureViewport,
} from '@hamur/ui-angular/reasoning-disclosure'

type Status = 'running' | 'done' | 'error'

const steps = [
  'Reading the question.',
  'It asks why the nightly build is slow.',
  'The log shows that the cache was not restored.',
  'The cache key includes the date, so it changes every night.',
  'A key made from the lockfile would be restored.',
  'Checking that nothing else reads the date.',
  'Writing the answer.',
]

@Component({
  selector: 'reasoning-disclosure-example',
  imports: [
    ReasoningDisclosureRoot,
    ReasoningDisclosureTrigger,
    ReasoningDisclosureTime,
    ReasoningDisclosurePanel,
    ReasoningDisclosureViewport,
    ReasoningDisclosureStatus,
  ],
  template: `
    <div class="stack">
      @for (current of [run()]; track current) {
        <div
          hamurReasoningDisclosureRoot
          class="reasoning-box"
          [status]="status()"
          [duration]="current === 0 ? 12000 : undefined"
        >
          <button hamurReasoningDisclosureTrigger class="reasoning-trigger">
            <span class="reasoning-label">{{ labels[status()] }}</span>
            <span hamurReasoningDisclosureTime class="reasoning-time"></span>
          </button>
          <div hamurReasoningDisclosurePanel class="reasoning-panel">
            <div hamurReasoningDisclosureViewport class="reasoning-viewport">
              @for (step of steps.slice(0, written()); track step) {
                <p class="reasoning-step">{{ step }}</p>
              }
            </div>
          </div>
          <div hamurReasoningDisclosureStatus></div>
        </div>
      }
      <div class="row">
        <button type="button" class="button" (click)="start('done')">Run</button>
        <button type="button" class="button" (click)="start('error')">Run and fail</button>
      </div>
    </div>
  `,
})
export default class Example {
  steps = steps
  labels = { running: 'Thinking', done: 'Thought for', error: 'Stopped after' }
  run = signal(0)
  status = signal<Status>('done')
  written = signal(steps.length)
  private timer: ReturnType<typeof setInterval> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer))
  }

  start(outcome: Status) {
    clearInterval(this.timer)
    const last = outcome === 'error' ? 4 : steps.length
    this.run.update((current) => current + 1)
    this.status.set('running')
    this.written.set(0)
    this.timer = setInterval(() => {
      this.written.update((count) => count + 1)
      if (this.written() === last) {
        clearInterval(this.timer)
        this.status.set(outcome)
      }
    }, 700)
  }
}
