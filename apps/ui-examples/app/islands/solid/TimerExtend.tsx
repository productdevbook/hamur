import { createSignal } from 'solid-js'
import { Timer } from '@hamur/ui-solid/timer'

export default function TimerExtendExample() {
  const [log, setLog] = createSignal('none')
  return (
    <div class="stack">
      <Timer.Root
        class="timer"
        duration={120000}
        autoStart
        announce={[60000]}
        labels={{ completed: 'You are signed out' }}
        onValueChange={(_, details) => setLog(details.reason)}
        onComplete={() => setLog('signed out')}
      >
        <Timer.Label class="timer-label">You will be signed out in</Timer.Label>
        <Timer.Value class="timer-value" />
        <div class="timer-controls">
          <Timer.Trigger class="button" action="add">
            Add 1 minute
          </Timer.Trigger>
        </div>
      </Timer.Root>
      <p class="muted timer-log">last change {log()}</p>
    </div>
  )
}
