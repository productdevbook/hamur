import * as React from 'react'
import { Timer } from '@hamur/ui-react/timer'

const nextMidnight = () => {
  const date = new Date()
  date.setUTCHours(24, 0, 0, 0)
  return date.getTime()
}

export default function TimerTargetExample() {
  const [target] = React.useState(nextMidnight)
  return (
    <Timer.Root className="timer" target={target} largestUnit="hours">
      <Timer.Label className="timer-label">The sale ends at midnight UTC, in</Timer.Label>
      <Timer.Value className="timer-value timer-units">
        <Timer.Segment unit="hours" />
        <Timer.SegmentLabel className="timer-unit" unit="hours" unitDisplay="short" />
        <Timer.Segment unit="minutes" />
        <Timer.SegmentLabel className="timer-unit" unit="minutes" unitDisplay="short" />
        <Timer.Segment unit="seconds" />
        <Timer.SegmentLabel className="timer-unit" unit="seconds" unitDisplay="short" />
      </Timer.Value>
      <div className="timer-controls">
        <Timer.Trigger className="button button-square timer-toggle" action="toggle">
          <svg className="timer-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
          <svg className="timer-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
        </Timer.Trigger>
      </div>
    </Timer.Root>
  )
}
