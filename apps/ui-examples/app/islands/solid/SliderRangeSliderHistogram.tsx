import { createSignal, For } from 'solid-js'
import { NumberField } from '@hamur/ui-solid/number-field'
import { Slider } from '@hamur/ui-solid/slider'

const min = 0
const max = 500
// How many stays each equal slice of `min` to `max` has.
const bins = [3, 5, 8, 12, 17, 22, 26, 24, 21, 18, 15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 4]
const peak = Math.max(...bins)
const width = (max - min) / bins.length
// The price of each stay, spread over its slice.
const prices = bins.flatMap((size, index) =>
  Array.from({ length: size }, (_, stay) =>
    Math.floor(min + width * (index + (stay + 0.5) / size)),
  ),
)

const format: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}
const money = new Intl.NumberFormat('en-US', format)
const price = (value: number) =>
  value === max ? `${money.format(value)} or more` : money.format(value)

function summarize([low, high]: readonly number[]) {
  const count = prices.filter((value) => value >= low && value <= high).length
  return `${count} stays from ${money.format(low)} to ${price(high)}`
}

const fields = ['Minimum', 'Maximum']

function Bars(props: { class: string }) {
  return (
    <div class={props.class}>
      <For each={bins}>
        {(size) => <span class="price-bar" style={{ height: `${(size / peak) * 100}%` }} />}
      </For>
    </div>
  )
}

export default function SliderRangeSliderHistogramExample() {
  const [range, setRange] = createSignal([80, 260])
  const [status, setStatus] = createSignal('')

  const commit = (next: readonly number[]) => setStatus(summarize(next))
  const field = (index: number, value: number | null) => {
    const [low, high] = range()
    const next = index === 0 ? [value, high] : [low, value]
    if (value === null || next[0]! > next[1]!) {
      return null
    }
    setRange(next as number[])
    return next as number[]
  }

  return (
    <div class="price-filter">
      <Slider.Root
        class="slider price-slider"
        value={range()}
        onValueChange={(next) => setRange(next as number[])}
        onValueCommitted={(next) => commit(next as number[])}
        min={min}
        max={max}
        largeStep={50}
        locale="en-US"
        format={format}
      >
        <div class="slider-head">
          <Slider.Label>Price per night</Slider.Label>
          <Slider.Value class="muted" />
        </div>
        <p class="muted price-summary">{summarize(range())}</p>
        <div class="price-histogram" aria-hidden="true">
          <Bars class="price-bars" />
          <Bars class="price-bars price-bars-selected" />
        </div>
        <Slider.Control class="slider-control">
          <Slider.Track class="slider-track">
            <Slider.Indicator class="slider-indicator" />
            <Slider.Thumb
              index={0}
              aria-label="Minimum price"
              getAriaValueText={(_, value) => price(value)}
              class="slider-thumb price-thumb"
            />
            <Slider.Thumb
              index={1}
              aria-label="Maximum price"
              getAriaValueText={(_, value) => price(value)}
              class="slider-thumb price-thumb"
            />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div class="price-fields">
        <For each={fields}>
          {(label) => (
            <NumberField.Root
              class="price-field"
              value={range()[fields.indexOf(label)]}
              min={label === 'Minimum' ? min : range()[0]}
              max={label === 'Minimum' ? range()[1] : max}
              locale="en-US"
              format={format}
              onValueChange={(value) => field(fields.indexOf(label), value)}
              onValueCommitted={(value) => {
                const next = field(fields.indexOf(label), value)
                if (next) {
                  commit(next)
                }
              }}
            >
              <span>{label}</span>
              <NumberField.Input class="input price-input" aria-label={`${label} price`} />
            </NumberField.Root>
          )}
        </For>
      </div>
      <p class="price-status" role="status">
        {status()}
      </p>
    </div>
  )
}
