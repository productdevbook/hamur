import * as React from 'react'
import { AngleSlider } from '@hamur/ui-react/angle-slider'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'

export default function AngleSliderFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="heading" className="field angle-slider-field">
        <Field.Label>Heading</Field.Label>
        <AngleSlider.Root className="angle-slider" defaultValue={90} step={5}>
          <AngleSlider.Control className="angle-slider-control">
            <AngleSlider.Indicator className="angle-slider-indicator" />
            <AngleSlider.Value className="angle-slider-value" />
            <AngleSlider.Thumb className="slider-thumb angle-slider-thumb" />
          </AngleSlider.Control>
        </AngleSlider.Root>
        <Field.Description className="muted">
          Arrows turn it by 5°, Shift and Page Up or Down by 15°.
        </Field.Description>
      </Field.Root>
      <button className="button" type="submit">
        Send
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
