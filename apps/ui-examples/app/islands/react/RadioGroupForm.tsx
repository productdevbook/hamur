import * as React from 'react'
import { Radio } from '@hamur/ui-react/radio'
import { RadioGroup } from '@hamur/ui-react/radio-group'
import { play } from './_play'

const sizes = [
  { value: 's', label: 'Small', disabled: false },
  { value: 'm', label: 'Medium', disabled: false },
  { value: 'l', label: 'Large', disabled: false },
  { value: 'xl', label: 'Extra large (sold out)', disabled: true },
]

export default function RadioGroupFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <RadioGroup
        className="stack"
        aria-label="T-shirt size"
        name="size"
        defaultValue="m"
        {...play('RadioGroup')}
      >
        {sizes.map((size) => (
          <label className="row" key={size.value}>
            <Radio.Root
              className="radio"
              value={size.value}
              aria-label={size.label}
              disabled={size.disabled}
              {...play('Root')}
            >
              <Radio.Indicator className="radio-indicator" {...play('Indicator')} />
            </Radio.Root>
            {size.label}
          </label>
        ))}
      </RadioGroup>
      <button className="button" type="submit">
        Order
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </form>
  )
}
