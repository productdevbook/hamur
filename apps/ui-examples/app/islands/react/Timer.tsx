import { Timer } from '@hamur/ui-react/timer'
import { play } from './_play'

export default function TimerExample() {
  return (
    <Timer.Root className="timer" duration={1500000} {...play('Root')}>
      <Timer.Label className="timer-label" {...play('Label')}>
        Focus session
      </Timer.Label>
      <Timer.Value className="timer-value" {...play('Value')} />
      <div className="timer-bar" />
      <div className="timer-controls">
        <Timer.Trigger
          className="button button-square timer-toggle"
          action="toggle"
          {...play('Trigger')}
        >
          <svg className="timer-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
          <svg className="timer-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
        </Timer.Trigger>
        <Timer.Trigger
          {...play('Trigger')}
          className="button button-square timer-reset"
          action="reset"
        >
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </Timer.Trigger>
      </div>
    </Timer.Root>
  )
}
