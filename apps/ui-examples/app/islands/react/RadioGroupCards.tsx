import * as React from 'react'
import { Radio } from '@hamur/ui-react/radio'
import { RadioGroup } from '@hamur/ui-react/radio-group'
import { play } from './_play'

const options = [
  { value: 'standard', title: 'Standard', detail: '5 to 7 days · Free' },
  { value: 'express', title: 'Express', detail: '2 days · $9' },
  { value: 'overnight', title: 'Overnight', detail: 'Next morning · $24' },
]

export default function RadioGroupCardsExample() {
  const [delivery, setDelivery] = React.useState('standard')
  return (
    <div className="stack">
      <RadioGroup
        className="stack"
        aria-label="Delivery speed"
        value={delivery}
        {...play('RadioGroup', { onValueChange: setDelivery })}
      >
        {options.map((option) => (
          <label className="radio-card" key={option.value}>
            <Radio.Root
              className="radio"
              value={option.value}
              aria-label={option.title}
              {...play('Root')}
            >
              <Radio.Indicator className="radio-indicator" {...play('Indicator')} />
            </Radio.Root>
            <span className="radio-card-text">
              <span className="radio-card-title">{option.title}</span>
              <span className="muted">{option.detail}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
      <p className="muted">Delivery: {delivery}</p>
    </div>
  )
}
