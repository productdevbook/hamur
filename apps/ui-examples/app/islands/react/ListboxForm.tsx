import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

const sizes = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
]
const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'olives', label: 'Olives' },
  { value: 'peppers', label: 'Peppers' },
]

export default function ListboxFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        // A multiple listbox submits one entry per value: toppings=cheese&toppings=olives.
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="size" className="field">
        <Field.Label className="listbox-label">Size</Field.Label>
        <Listbox.Root className="listbox" required {...play('Root')}>
          {sizes.map((size) => (
            <Listbox.Item
              key={size.value}
              value={size.value}
              className="listbox-item"
              {...play('Item')}
            >
              <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                {size.label}
              </Listbox.ItemText>
            </Listbox.Item>
          ))}
        </Listbox.Root>
        <Field.Error className="error" />
      </Field.Root>
      <Field.Root name="toppings" className="field">
        <Field.Label className="listbox-label">Toppings</Field.Label>
        <Listbox.Root
          className="listbox"
          multiple
          defaultValue={['cheese', 'olives']}
          {...play('Root')}
        >
          {toppings.map((topping) => (
            <Listbox.Item
              key={topping.value}
              value={topping.value}
              className="listbox-item"
              {...play('Item')}
            >
              <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                {topping.label}
              </Listbox.ItemText>
            </Listbox.Item>
          ))}
        </Listbox.Root>
      </Field.Root>
      <button className="button" type="submit">
        Order
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
