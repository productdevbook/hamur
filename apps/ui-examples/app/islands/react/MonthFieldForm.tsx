import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { MonthField } from '@hamur/ui-react/month-field'

export default function MonthFieldFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="expiry" className="field">
        <Field.Label>Card expiry</Field.Label>
        <MonthField.Root className="date-field" locale="en-US" today="2026-11-07" required>
          <MonthField.Input className="date-field-input" />
        </MonthField.Root>
        <Field.Error className="error" />
      </Field.Root>
      <button className="button" type="submit">
        Pay
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
