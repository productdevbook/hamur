import { Component } from '@angular/core'
import { Timer } from '@hamur/ui-angular/timer'

const nextMidnight = () => {
  const date = new Date()
  date.setUTCHours(24, 0, 0, 0)
  return date.getTime()
}

@Component({
  selector: 'timer-target-example',
  imports: [Timer],
  template: `
    <div hamurTimerRoot class="timer" [target]="target" largestUnit="hours">
      <span hamurTimerLabel class="timer-label">The sale ends at midnight UTC, in</span>
      <time hamurTimerValue class="timer-value timer-units">
        <span hamurTimerSegment unit="hours"></span>
        <span hamurTimerSegmentLabel class="timer-unit" unit="hours" unitDisplay="short"></span>
        <span hamurTimerSegment unit="minutes"></span>
        <span hamurTimerSegmentLabel class="timer-unit" unit="minutes" unitDisplay="short"></span>
        <span hamurTimerSegment unit="seconds"></span>
        <span hamurTimerSegmentLabel class="timer-unit" unit="seconds" unitDisplay="short"></span>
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
      </div>
    </div>
  `,
})
export default class Example {
  target = nextMidnight()
}
