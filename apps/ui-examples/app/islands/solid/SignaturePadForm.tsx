import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SignaturePad, getSignatureBounds } from '@hamur/ui-solid/signature-pad'
import type { SignaturePadValue } from '@hamur/ui-solid/signature-pad'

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
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) =>
        setSubmitted(sent(details.event.target as HTMLFormElement))
      }
      onReset={() => setSubmitted('')}
    >
      <Field.Root name="signature" class="field" validate={validate}>
        <Field.Label>Signature</Field.Label>
        <SignaturePad.Root class="signature-pad" required>
          <SignaturePad.Control class="signature-pad-control">
            <SignaturePad.Guide class="signature-pad-guide">×</SignaturePad.Guide>
            <SignaturePad.Strokes />
          </SignaturePad.Control>
          <SignaturePad.Undo class="button signature-pad-button">Undo</SignaturePad.Undo>
          <SignaturePad.Redo class="button signature-pad-button">Redo</SignaturePad.Redo>
          <SignaturePad.Clear class="button signature-pad-button">Clear</SignaturePad.Clear>
        </SignaturePad.Root>
        <Field.Description class="muted">
          The form sends the signature as a PNG data URL.
        </Field.Description>
        <Field.Error class="error" match="valueMissing">
          Sign before you send.
        </Field.Error>
        <Field.Error class="error" match="customError" />
      </Field.Root>
      <div class="row">
        <button class="button" type="reset">
          Reset
        </button>
        <button class="button" type="submit">
          Send
        </button>
      </div>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
