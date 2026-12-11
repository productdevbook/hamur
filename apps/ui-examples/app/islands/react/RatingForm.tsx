import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { Rating } from '@hamur/ui-react/rating'

const stars = [1, 2, 3, 4, 5]

export default function RatingFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="stay" className="field">
        <Field.Label className="rating-label">Rate your stay</Field.Label>
        <Rating.Root className="rating" required>
          {stars.map((star) => (
            <Rating.Item key={star} value={star} className="rating-item" />
          ))}
        </Rating.Root>
        <Field.Description className="muted">
          From 1 star (poor) to 5 (excellent).
        </Field.Description>
        <Field.Error className="error" match="valueMissing">
          Choose a rating before you send.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Send
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
