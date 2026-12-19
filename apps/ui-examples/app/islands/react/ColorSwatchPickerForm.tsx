import * as React from 'react'
import { ColorSwatchPicker } from '@hamur/ui-react/color-swatch-picker'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { play } from './_play'

const tokens = [
  { name: 'Danger', value: '#e5484d' },
  { name: 'Warning', value: '#f76b15' },
  { name: 'Caution', value: '#ffc53d' },
  { name: 'Success', value: '#46a758' },
  { name: 'Info', value: '#0090ff' },
  { name: 'Brand', value: '#8e4ec6' },
]

export default function ColorSwatchPickerFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="accent" className="field">
        <Field.Label>Accent token</Field.Label>
        <ColorSwatchPicker.Root className="color-swatch-picker" required {...play('Root')}>
          {tokens.map((t) => (
            <ColorSwatchPicker.Item
              key={t.value}
              value={t.value}
              aria-label={t.name}
              className="color-swatch-picker-item"
              {...play('Item')}
            />
          ))}
        </ColorSwatchPicker.Root>
        <Field.Description className="muted">Buttons and links use this token.</Field.Description>
        <Field.Error className="error" match="valueMissing">
          Choose an accent token before you save.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
