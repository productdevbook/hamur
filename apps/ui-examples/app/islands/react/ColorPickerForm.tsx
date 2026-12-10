import * as React from 'react'
import { ColorPicker } from '@hamur/ui-react/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-react/color-swatch-picker'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'

const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']

export default function ColorPickerFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="brand" className="field">
        <Field.Label>Brand color</Field.Label>
        <ColorPicker.Root className="color-picker" required>
          <ColorPicker.Input className="input color-picker-input" placeholder="#rrggbb" />
          <ColorSwatchPicker.Root className="color-swatch-picker" aria-label="Presets">
            {presets.map((color) => (
              <ColorSwatchPicker.Item
                key={color}
                value={color}
                className="color-swatch-picker-item"
              />
            ))}
          </ColorSwatchPicker.Root>
        </ColorPicker.Root>
        <Field.Description className="muted">Type a color or pick a preset.</Field.Description>
        <Field.Error className="error" match="valueMissing">
          Choose a brand color before you send.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Send
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
