import { createSignal, For } from 'solid-js'
import { MeterGroup } from '@hamur/ui-solid/meter-group'

const categories = ['Rent', 'Food', 'Travel']
const format: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}

export default function MeterGroupOverflowExample() {
  const [travel, setTravel] = createSignal(200)
  return (
    <div class="stack">
      <MeterGroup.Root class="range" value={[1200, 500, travel()]} max={2000} format={format}>
        <div class="range-head">
          <MeterGroup.Label>Spent of $2,000</MeterGroup.Label>
          <MeterGroup.Value class="muted range-group-value" />
        </div>
        <MeterGroup.Track class="range-track range-group-track">
          <For each={categories}>
            {(_, index) => <MeterGroup.Indicator class="range-group-fill" index={index()} />}
          </For>
        </MeterGroup.Track>
        <div class="range-group-legend">
          <For each={categories}>
            {(category, index) => (
              <MeterGroup.Item class="range-group-item" index={index()}>
                <MeterGroup.ItemLabel>{category}</MeterGroup.ItemLabel>
                <MeterGroup.ItemValue class="muted" />
              </MeterGroup.Item>
            )}
          </For>
        </div>
      </MeterGroup.Root>
      <div class="row">
        <button type="button" class="button" onClick={() => setTravel(600)}>
          Book a trip
        </button>
        <button type="button" class="button" onClick={() => setTravel(200)}>
          Cancel the trip
        </button>
      </div>
    </div>
  )
}
