import * as React from 'react'
import { MeterGroup } from '@hamur/ui-react/meter-group'

const categories = ['Rent', 'Food', 'Travel']
const format: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}

export default function MeterGroupOverflowExample() {
  const [travel, setTravel] = React.useState(200)
  const value = [1200, 500, travel]
  return (
    <div className="stack">
      <MeterGroup.Root className="range" value={value} max={2000} format={format}>
        <div className="range-head">
          <MeterGroup.Label>Spent of $2,000</MeterGroup.Label>
          <MeterGroup.Value className="muted range-group-value" />
        </div>
        <MeterGroup.Track className="range-track range-group-track">
          {categories.map((category, index) => (
            <MeterGroup.Indicator key={category} className="range-group-fill" index={index} />
          ))}
        </MeterGroup.Track>
        <div className="range-group-legend">
          {categories.map((category, index) => (
            <MeterGroup.Item key={category} className="range-group-item" index={index}>
              <MeterGroup.ItemLabel>{category}</MeterGroup.ItemLabel>
              <MeterGroup.ItemValue className="muted" />
            </MeterGroup.Item>
          ))}
        </div>
      </MeterGroup.Root>
      <div className="row">
        <button type="button" className="button" onClick={() => setTravel(600)}>
          Book a trip
        </button>
        <button type="button" className="button" onClick={() => setTravel(200)}>
          Cancel the trip
        </button>
      </div>
    </div>
  )
}
