import { Component, DestroyRef, computed, inject, signal } from '@angular/core'
import { RollingNumber } from '@hamur/ui-angular/rolling-number'

const quotes = [184.2, 184.95, 184.6, 186.1, 199.99, 200.05, 198.4, 185.7]

@Component({
  selector: 'rolling-number-live-example',
  imports: [RollingNumber],
  template: `
    <div class="rolling-number-demo">
      <p class="rolling-number-row">
        <span>Share price</span>
        <span hamurRollingNumber
          class="rolling-number rolling-number-large rolling-number-tinted"
          [value]="quote()"
          locale="en-US"
          [format]="dollars"
        ></span>
      </p>
      <button type="button" class="button" (click)="toggle()">
        {{ running() ? 'Pause updates' : 'Start updates' }}
      </button>
    </div>
  `,
})
export default class Example {
  readonly dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
  running = signal(false)
  tick = signal(0)
  quote = computed(() => quotes[this.tick()])
  private timer: ReturnType<typeof setInterval> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer))
  }

  toggle() {
    clearInterval(this.timer)
    if (!this.running())
      this.timer = setInterval(() => this.tick.update((at) => (at + 1) % quotes.length), 1500)
    this.running.update((value) => !value)
  }
}
