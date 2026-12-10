import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SignaturePad, getSignatureBounds } from '@hamur/ui-react/signature-pad'
import type { SignaturePadValue } from '@hamur/ui-react/signature-pad'

function validate(value: unknown) {
  const bounds = getSignatureBounds(value as SignaturePadValue)
  return bounds && bounds.width < 60 ? 'Draw a signature at least 60 px wide.' : null
}

function sent(form: HTMLFormElement) {
  return [...new FormData(form)]
    .map(([key, value]) => {
      const text = String(value)
      return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
    })
    .join('&')
}

export default function SignaturePadFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) =>
        setSubmitted(sent(details.event.target as HTMLFormElement))
      }
      onReset={() => setSubmitted('')}
    >
      <Field.Root name="signature" className="field" validate={validate}>
        <Field.Label>Signature</Field.Label>
        <SignaturePad.Root className="signature-pad" required>
          <SignaturePad.Control className="signature-pad-control">
            <SignaturePad.Guide className="signature-pad-guide">×</SignaturePad.Guide>
            <SignaturePad.Strokes />
          </SignaturePad.Control>
          <SignaturePad.Undo className="button signature-pad-button">Undo</SignaturePad.Undo>
          <SignaturePad.Redo className="button signature-pad-button">Redo</SignaturePad.Redo>
          <SignaturePad.Clear className="button signature-pad-button">Clear</SignaturePad.Clear>
        </SignaturePad.Root>
        <Field.Description className="muted">
          The form sends the signature as a PNG data URL.
        </Field.Description>
        <Field.Error className="error" match="valueMissing">
          Sign before you send.
        </Field.Error>
        <Field.Error className="error" match="customError" />
      </Field.Root>
      <div className="row">
        <button className="button" type="reset">
          Reset
        </button>
        <button className="button" type="submit">
          Send
        </button>
      </div>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
