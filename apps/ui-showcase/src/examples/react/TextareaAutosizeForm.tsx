import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { TextareaAutosize } from '@hamur/ui-react/textarea-autosize'
import { play } from '../play'

const FEEDBACK = 'Fast checkout.\nClear prices.'

export default function TextareaAutosizeFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="feedback" className="field">
        <Field.Label>Feedback</Field.Label>
        <TextareaAutosize
          className="textarea-autosize"
          defaultValue={FEEDBACK}
          minRows={3}
          maxRows={8}
          required
          {...play('TextareaAutosize')}
        />
        <Field.Error className="error" match="valueMissing">
          Write some feedback.
        </Field.Error>
      </Field.Root>
      <div className="row">
        <button className="button" type="submit">
          Send
        </button>
        <button className="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
