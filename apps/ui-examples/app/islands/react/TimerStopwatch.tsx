import * as React from 'react'
import { Timer } from '@hamur/ui-react/timer'

export default function TimerStopwatchExample() {
  const actions = React.useRef<Timer.Root.Actions | null>(null)
  const [laps, setLaps] = React.useState<number[]>([])
  const lap = () => {
    const time = actions.current?.getTime()
    if (time) setLaps((previous) => [...previous, time.total])
  }
  return (
    <div className="stack">
      <Timer.Root
        className="timer"
        mode="stopwatch"
        interval={10}
        largestUnit="minutes"
        actionsRef={actions}
        onValueChange={(value) => {
          if (value.elapsed === 0 && value.startedAt === null) setLaps([])
        }}
      >
        <Timer.Label className="timer-label">Stopwatch</Timer.Label>
        <Timer.Value className="timer-value">
          <Timer.Segment unit="minutes" />
          <Timer.Separator />
          <Timer.Segment unit="seconds" />
          <Timer.Separator>.</Timer.Separator>
          <Timer.Segment className="timer-fraction" unit="milliseconds" />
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
          <button type="button" className="button" onClick={lap}>
            Lap
          </button>
          <Timer.Trigger className="button" action="reset">
            Reset
          </Timer.Trigger>
        </div>
      </Timer.Root>
      <ol className="timer-laps">
        {laps.map((total, index) => (
          <li key={index}>
            Lap {index + 1} · {(total / 1000).toFixed(2)} s
          </li>
        ))}
      </ol>
    </div>
  )
}
