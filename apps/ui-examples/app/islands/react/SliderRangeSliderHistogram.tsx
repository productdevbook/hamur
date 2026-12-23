import * as React from 'react'
import { NumberField } from '@hamur/ui-react/number-field'
import { Slider } from '@hamur/ui-react/slider'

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

const bars = bins.map((size, index) => (
  <span key={index} className="price-bar" style={{ height: `${(size / peak) * 100}%` }} />
))

export default function SliderRangeSliderHistogramExample() {
  const [range, setRange] = React.useState([80, 260])
  const [status, setStatus] = React.useState('')
  const [low, high] = range

  const commit = (next: readonly number[]) => setStatus(summarize(next))
  const field = (index: number, value: number | null) => {
    const next = index === 0 ? [value, high] : [low, value]
    if (value === null || next[0]! > next[1]!) {
      return null
    }
    setRange(next as number[])
    return next as number[]
  }

  return (
    <div className="price-filter">
      <Slider.Root
        className="slider price-slider"
        value={range}
        onValueChange={(next) => setRange(next as number[])}
        onValueCommitted={(next) => commit(next as number[])}
        min={min}
        max={max}
        largeStep={50}
        locale="en-US"
        format={format}
      >
        <div className="slider-head">
          <Slider.Label>Price per night</Slider.Label>
          <Slider.Value className="muted" />
        </div>
        <p className="muted price-summary">{summarize(range)}</p>
        <div className="price-histogram" aria-hidden="true">
          <div className="price-bars">{bars}</div>
          <div className="price-bars price-bars-selected">{bars}</div>
        </div>
        <Slider.Control className="slider-control">
          <Slider.Track className="slider-track">
            <Slider.Indicator className="slider-indicator" />
            <Slider.Thumb
              index={0}
              aria-label="Minimum price"
              getAriaValueText={(_, value) => price(value)}
              className="slider-thumb price-thumb"
            />
            <Slider.Thumb
              index={1}
              aria-label="Maximum price"
              getAriaValueText={(_, value) => price(value)}
              className="slider-thumb price-thumb"
            />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div className="price-fields">
        {['Minimum', 'Maximum'].map((label, index) => (
          <NumberField.Root
            key={label}
            className="price-field"
            value={range[index]}
            min={index === 0 ? min : low}
            max={index === 0 ? high : max}
            locale="en-US"
            format={format}
            onValueChange={(value) => field(index, value)}
            onValueCommitted={(value) => {
              const next = field(index, value)
              if (next) {
                commit(next)
              }
            }}
          >
            <span>{label}</span>
            <NumberField.Input className="input price-input" aria-label={`${label} price`} />
          </NumberField.Root>
        ))}
      </div>
      <p className="price-status" role="status">
        {status}
      </p>
    </div>
  )
}
