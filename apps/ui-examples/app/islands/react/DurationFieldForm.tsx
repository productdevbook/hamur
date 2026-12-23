import * as React from 'react'
import { DurationField } from '@hamur/ui-react/duration-field'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'

export default function DurationFieldFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="shift" className="field">
        <Field.Label>Shift length (at most 12 hours)</Field.Label>
        <DurationField.Root className="duration-box" max="PT12H" required>
          <DurationField.Input className="duration-box-input" />
        </DurationField.Root>
        <Field.Error className="duration-error" />
      </Field.Root>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="duration-result">{submitted}</pre> : null}
    </Form>
  )
}
