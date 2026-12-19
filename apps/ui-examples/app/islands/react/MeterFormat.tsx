import { Meter } from '@hamur/ui-react/meter'
import { play } from './_play'

const celsius: Intl.NumberFormatOptions = { style: 'unit', unit: 'celsius' }
const dollars: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}

export default function MeterFormatExample() {
  return (
    <div className="stack">
      <Meter.Root
        className="range"
        aria-label="Room temperature"
        value={21}
        min={10}
        max={30}
        locale="en-US"
        format={celsius}
        {...play('Root')}
      >
        <div className="range-head">
          <Meter.Label {...play('Label')}>Room temperature</Meter.Label>
          <Meter.Value className="muted" {...play('Value')} />
        </div>
        <Meter.Track className="range-track" {...play('Track')}>
          <Meter.Indicator className="range-fill" {...play('Indicator')} />
        </Meter.Track>
      </Meter.Root>
      <Meter.Root
        className="range"
        aria-label="Budget spent"
        value={340}
        max={500}
        locale="en-US"
        format={dollars}
        {...play('Root')}
      >
        <div className="range-head">
          <Meter.Label {...play('Label')}>Budget spent</Meter.Label>
          <Meter.Value className="muted" {...play('Value')} />
        </div>
        <Meter.Track className="range-track" {...play('Track')}>
          <Meter.Indicator className="range-fill" {...play('Indicator')} />
        </Meter.Track>
      </Meter.Root>
    </div>
  )
}
