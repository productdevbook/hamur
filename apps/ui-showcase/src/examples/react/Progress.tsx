import * as React from 'react'
import { Progress } from '@hamur/ui-react/progress'
import { play } from '../play'

export default function ProgressExample() {
  const [value, setValue] = React.useState<number | null>(20)
  return (
    <div className="stack">
      <Progress.Root className="range" value={value} {...play('Root')}>
        <div className="range-head">
          <Progress.Label {...play('Label')}>Uploading</Progress.Label>
          <Progress.Value className="muted" {...play('Value')} />
        </div>
        <Progress.Track className="range-track" {...play('Track')}>
          <Progress.Indicator className="range-fill" {...play('Indicator')} />
        </Progress.Track>
      </Progress.Root>
      <div className="row">
        <button
          type="button"
          className="button"
          onClick={() => setValue((current) => Math.min(100, (current ?? 0) + 20))}
        >
          Add 20
        </button>
        <button type="button" className="button" onClick={() => setValue(null)}>
          Indeterminate
        </button>
        <button type="button" className="button" onClick={() => setValue(20)}>
          Reset
        </button>
      </div>
    </div>
  )
}
