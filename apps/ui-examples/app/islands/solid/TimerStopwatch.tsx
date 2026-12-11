import { createSignal, For } from 'solid-js'
import { Timer } from '@hamur/ui-solid/timer'

export default function TimerStopwatchExample() {
  const actions: { current: Timer.Root.Actions | null } = { current: null }
  const [laps, setLaps] = createSignal<number[]>([])
  const lap = () => {
    const time = actions.current?.getTime()
    if (time) setLaps((previous) => [...previous, time.total])
  }
  return (
    <div class="stack">
      <Timer.Root
        class="timer"
        mode="stopwatch"
        interval={10}
        largestUnit="minutes"
        actionsRef={actions}
        onValueChange={(value) => {
          if (value.elapsed === 0 && value.startedAt === null) setLaps([])
        }}
      >
        <Timer.Label class="timer-label">Stopwatch</Timer.Label>
        <Timer.Value class="timer-value">
          <Timer.Segment unit="minutes" />
          <Timer.Separator />
          <Timer.Segment unit="seconds" />
          <Timer.Separator>.</Timer.Separator>
          <Timer.Segment class="timer-fraction" unit="milliseconds" />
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
          <button type="button" class="button" onClick={lap}>
            Lap
          </button>
          <Timer.Trigger class="button" action="reset">
            Reset
          </Timer.Trigger>
        </div>
      </Timer.Root>
      <ol class="timer-laps">
        <For each={laps()}>
          {(total, index) => (
            <li>
              Lap {index() + 1} · {(total / 1000).toFixed(2)} s
            </li>
          )}
        </For>
      </ol>
    </div>
  )
}
