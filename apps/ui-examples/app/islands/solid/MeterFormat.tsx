import { Meter } from '@hamur/ui-solid/meter'
import { play } from './_play'

const celsius: Intl.NumberFormatOptions = { style: 'unit', unit: 'celsius' }
const dollars: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}

export default function MeterFormatExample() {
  return (
    <div class="stack">
      <Meter.Root
        class="range"
        aria-label="Room temperature"
        value={21}
        min={10}
        max={30}
        locale="en-US"
        format={celsius}
        {...play('Root')}
      >
        <div class="range-head">
          <Meter.Label {...play('Label')}>Room temperature</Meter.Label>
          <Meter.Value class="muted" {...play('Value')} />
        </div>
        <Meter.Track class="range-track" {...play('Track')}>
          <Meter.Indicator class="range-fill" {...play('Indicator')} />
        </Meter.Track>
      </Meter.Root>
      <Meter.Root
        class="range"
        aria-label="Budget spent"
        value={340}
        max={500}
        locale="en-US"
        format={dollars}
        {...play('Root')}
      >
        <div class="range-head">
          <Meter.Label {...play('Label')}>Budget spent</Meter.Label>
          <Meter.Value class="muted" {...play('Value')} />
        </div>
        <Meter.Track class="range-track" {...play('Track')}>
          <Meter.Indicator class="range-fill" {...play('Indicator')} />
        </Meter.Track>
      </Meter.Root>
    </div>
  )
}
