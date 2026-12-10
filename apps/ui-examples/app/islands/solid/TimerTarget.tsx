import { Timer } from '@hamur/ui-solid/timer'

const nextMidnight = () => {
  const date = new Date()
  date.setUTCHours(24, 0, 0, 0)
  return date.getTime()
}

export default function TimerTargetExample() {
  const target = nextMidnight()
  return (
    <Timer.Root class="timer" target={target} largestUnit="hours">
      <Timer.Label class="timer-label">The sale ends at midnight UTC, in</Timer.Label>
      <Timer.Value class="timer-value timer-units">
        <Timer.Segment unit="hours" />
        <Timer.SegmentLabel class="timer-unit" unit="hours" unitDisplay="short" />
        <Timer.Segment unit="minutes" />
        <Timer.SegmentLabel class="timer-unit" unit="minutes" unitDisplay="short" />
        <Timer.Segment unit="seconds" />
        <Timer.SegmentLabel class="timer-unit" unit="seconds" unitDisplay="short" />
      </Timer.Value>
      <div class="timer-controls">
        <Timer.Trigger class="button button-square timer-toggle" action="toggle">
          <svg class="timer-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
          <svg class="timer-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
        </Timer.Trigger>
      </div>
    </Timer.Root>
  )
}
