import * as React from 'react'
import { MeterGroup } from '@hamur/ui-react/meter-group'
import { play } from './_play'

const kinds = ['Apps', 'Photos', 'System']

export default function MeterGroupExample() {
  const [value, setValue] = React.useState([20, 35, 12])
  const changePhotos = (by: number) =>
    setValue(([apps, photos, system]) => [
      apps,
      Math.max(0, Math.min(100 - apps - system, photos + by)),
      system,
    ])
  return (
    <div className="stack">
      <MeterGroup.Root className="range" value={value} {...play('Root')}>
        <div className="range-head">
          <MeterGroup.Label {...play('Label')}>Storage used</MeterGroup.Label>
          <MeterGroup.Value className="muted" {...play('Value')} />
        </div>
        <MeterGroup.Track className="range-track range-group-track" {...play('Track')}>
          {kinds.map((kind, index) => (
            <MeterGroup.Indicator
              key={kind}
              className="range-group-fill"
              index={index}
              {...play('Indicator')}
            />
          ))}
        </MeterGroup.Track>
        <div className="range-group-legend">
          {kinds.map((kind, index) => (
            <MeterGroup.Item
              key={kind}
              className="range-group-item"
              index={index}
              {...play('Item')}
            >
              <MeterGroup.ItemLabel {...play('ItemLabel')}>{kind}</MeterGroup.ItemLabel>
              <MeterGroup.ItemValue className="muted" {...play('ItemValue')} />
            </MeterGroup.Item>
          ))}
        </div>
      </MeterGroup.Root>
      <div className="row">
        <button type="button" className="button" onClick={() => changePhotos(-10)}>
          Delete photos
        </button>
        <button type="button" className="button" onClick={() => changePhotos(10)}>
          Import photos
        </button>
      </div>
    </div>
  )
}
