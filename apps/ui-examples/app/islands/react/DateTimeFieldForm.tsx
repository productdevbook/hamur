import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { DateTimeField } from '@hamur/ui-react/date-time-field'

export default function DateTimeFieldFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="starts" className="field">
        <Field.Label>Starts at</Field.Label>
        <DateTimeField.Root className="date-field" locale="en-US" today="2026-11-07" required>
          <DateTimeField.Input className="date-field-input" />
        </DateTimeField.Root>
        <Field.Error className="error" />
      </Field.Root>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
