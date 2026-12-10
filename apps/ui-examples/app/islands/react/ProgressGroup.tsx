import * as React from 'react'
import { ProgressGroup } from '@hamur/ui-react/progress-group'
import { play } from './_play'

const stages = ['Upload', 'Process', 'Publish']
const steps = [
  [20, 0, 0],
  [40, 0, 0],
  [40, 20, 0],
  [40, 35, 0],
  [40, 35, 15],
  [40, 35, 25],
]

export default function ProgressGroupExample() {
  const [step, setStep] = React.useState(0)
  return (
    <div className="stack">
      <ProgressGroup.Root className="range" value={steps[step]} {...play('Root')}>
        <div className="range-head">
          <ProgressGroup.Label {...play('Label')}>Publishing the video</ProgressGroup.Label>
          <ProgressGroup.Value className="muted" {...play('Value')} />
        </div>
        <ProgressGroup.Track className="range-track range-group-track" {...play('Track')}>
          {stages.map((stage, index) => (
            <ProgressGroup.Indicator
              key={stage}
              className="range-group-fill"
              index={index}
              {...play('Indicator')}
            />
          ))}
        </ProgressGroup.Track>
        <div className="range-group-legend">
          {stages.map((stage, index) => (
            <ProgressGroup.Item
              key={stage}
              className="range-group-item"
              index={index}
              {...play('Item')}
            >
              <ProgressGroup.ItemLabel {...play('ItemLabel')}>{stage}</ProgressGroup.ItemLabel>
              <ProgressGroup.ItemValue className="muted" {...play('ItemValue')} />
            </ProgressGroup.Item>
          ))}
        </div>
      </ProgressGroup.Root>
      <div className="row">
        <button
          type="button"
          className="button"
          onClick={() => setStep((current) => Math.min(steps.length - 1, current + 1))}
        >
          Next step
        </button>
        <button type="button" className="button" onClick={() => setStep(0)}>
          Reset
        </button>
      </div>
    </div>
  )
}
