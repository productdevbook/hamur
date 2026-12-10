import * as React from 'react'
import { Radio } from '@hamur/ui-react/radio'
import { RadioGroup } from '@hamur/ui-react/radio-group'
import { play } from './_play'

export default function RadioExample() {
  const [size, setSize] = React.useState('medium')
  return (
    <div className="stack">
      <RadioGroup className="stack" defaultValue="medium" onValueChange={setSize}>
        <label className="row">
          <Radio.Root className="radio" value="small" {...play('Root')}>
            <Radio.Indicator className="radio-indicator" {...play('Indicator')} />
          </Radio.Root>
          Small
        </label>
        <label className="row">
          <Radio.Root className="radio" value="medium" {...play('Root')}>
            <Radio.Indicator className="radio-indicator" {...play('Indicator')} />
          </Radio.Root>
          Medium
        </label>
        <label className="row">
          <Radio.Root className="radio" value="large" disabled {...play('Root')}>
            <Radio.Indicator className="radio-indicator" {...play('Indicator')} />
          </Radio.Root>
          Large (sold out)
        </label>
      </RadioGroup>
      <p className="muted">Size: {size}</p>
    </div>
  )
}
