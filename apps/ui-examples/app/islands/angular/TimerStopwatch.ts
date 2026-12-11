import { Component, signal } from '@angular/core'
import { Timer, type TimerRootActions, type TimerValueChangeEvent } from '@hamur/ui-angular/timer'

@Component({
  selector: 'timer-stopwatch-example',
  imports: [Timer],
  template: `
    <div class="stack">
      <div
        hamurTimerRoot
        class="timer"
        mode="stopwatch"
        [interval]="10"
        largestUnit="minutes"
        [actionsRef]="actions"
        (valueChange)="onValueChange($event)"
      >
        <span hamurTimerLabel class="timer-label">Stopwatch</span>
        <time hamurTimerValue class="timer-value">
          <span hamurTimerSegment unit="minutes"></span>
          <span hamurTimerSeparator></span>
          <span hamurTimerSegment unit="seconds"></span>
          <span hamurTimerSeparator>.</span>
          <span hamurTimerSegment class="timer-fraction" unit="milliseconds"></span>
        </time>
        <div class="timer-controls">
          <button hamurTimerTrigger class="button button-square timer-toggle" action="toggle">
            <svg class="timer-icon-play" width="16" height="16" viewBox="0 0 24 24">
              <polygon points="6 3 20 12 6 21 6 3" />
            </svg>
            <svg class="timer-icon-pause" width="16" height="16" viewBox="0 0 24 24">
              <rect width="4" height="16" x="14" y="4" rx="1" />
              <rect width="4" height="16" x="6" y="4" rx="1" />
            </svg>
          </button>
          <button type="button" class="button" (click)="lap()">Lap</button>
          <button hamurTimerTrigger class="button" action="reset">Reset</button>
        </div>
      </div>
      <ol class="timer-laps">
        @for (total of laps(); track $index) {
          <li>Lap {{ $index + 1 }} · {{ (total / 1000).toFixed(2) }} s</li>
        }
      </ol>
    </div>
  `,
})
export default class Example {
  actions: { current: TimerRootActions | null } = { current: null }
  laps = signal<number[]>([])

  lap() {
    const time = this.actions.current?.getTime()
    if (time) this.laps.update((previous) => [...previous, time.total])
  }

  onValueChange({ value }: TimerValueChangeEvent) {
    if (value.elapsed === 0 && value.startedAt === null) this.laps.set([])
  }
}
