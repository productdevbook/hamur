import { createSignal } from 'solid-js'
import { Meter } from '@hamur/ui-solid/meter'
import { play } from '../play'

export default function MeterExample() {
  const [value, setValue] = createSignal(24)
  return (
    <div class="stack">
      <Meter.Root class="range" value={value()} {...play('Root')}>
        <div class="range-head">
          <Meter.Label {...play('Label')}>Storage used</Meter.Label>
          <Meter.Value class="muted" {...play('Value')} />
        </div>
        <Meter.Track class="range-track" {...play('Track')}>
          <Meter.Indicator class="range-fill" {...play('Indicator')} />
        </Meter.Track>
      </Meter.Root>
      <div class="row">
        <button
          type="button"
          class="button"
          onClick={() => setValue((current) => Math.max(0, current - 10))}
        >
          Free 10
        </button>
        <button
          type="button"
          class="button"
          onClick={() => setValue((current) => Math.min(100, current + 10))}
        >
          Use 10
        </button>
      </div>
    </div>
  )
}
