import * as React from 'react'
import { Progress } from '@hamur/ui-react/progress'
import { play } from './_play'

export default function ProgressUploadExample() {
  const [value, setValue] = React.useState(0)
  const [running, setRunning] = React.useState(false)
  const done = value >= 100
  const active = running && !done
  React.useEffect(() => {
    if (!active) return undefined
    const timer = setInterval(() => setValue((current) => Math.min(100, current + 10)), 250)
    return () => clearInterval(timer)
  }, [active])
  const press = () => {
    if (done) setValue(0)
    setRunning(done ? true : !running)
  }
  return (
    <div className="stack">
      <Progress.Root className="range" value={value} aria-label="report.pdf" {...play('Root')}>
        <div className="range-head">
          <Progress.Label {...play('Label')}>report.pdf</Progress.Label>
          <Progress.Value className="muted" {...play('Value')} />
        </div>
        <Progress.Track className="range-track" {...play('Track')}>
          <Progress.Indicator className="range-fill" {...play('Indicator')} />
        </Progress.Track>
      </Progress.Root>
      <div className="row">
        <button type="button" className="button" onClick={press}>
          {done ? 'Restart' : active ? 'Pause' : value > 0 ? 'Resume' : 'Start'}
        </button>
      </div>
      <p className="muted" role="status">
        {done
          ? 'Upload complete'
          : active
            ? 'Uploading…'
            : value > 0
              ? 'Paused'
              : 'Ready to upload'}
      </p>
    </div>
  )
}
