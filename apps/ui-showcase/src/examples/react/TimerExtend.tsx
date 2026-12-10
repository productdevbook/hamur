import * as React from 'react'
import { Timer } from '@hamur/ui-react/timer'

export default function TimerExtendExample() {
  const [log, setLog] = React.useState('none')
  return (
    <div className="stack">
      <Timer.Root
        className="timer"
        duration={120000}
        autoStart
        announce={[60000]}
        labels={{ completed: 'You are signed out' }}
        onValueChange={(_, details) => setLog(details.reason)}
        onComplete={() => setLog('signed out')}
      >
        <Timer.Label className="timer-label">You will be signed out in</Timer.Label>
        <Timer.Value className="timer-value" />
        <div className="timer-controls">
          <Timer.Trigger className="button" action="add">
            Add 1 minute
          </Timer.Trigger>
        </div>
      </Timer.Root>
      <p className="muted timer-log">last change {log}</p>
    </div>
  )
}
