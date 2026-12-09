import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SignaturePad } from '@hamur/ui-solid/signature-pad'
import { Tabs } from '@hamur/ui-solid/tabs'

function sent(form: HTMLFormElement) {
  return [...new FormData(form)]
    .map(([key, value]) => {
      const text = String(value)
      return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
    })
    .join('&')
}

export default function SignaturePadDrawOrTypeExample() {
  const [mode, setMode] = createSignal('draw')
  const [typed, setTyped] = createSignal('')
  const [drawn, setDrawn] = createSignal(false)
  const [submitted, setSubmitted] = createSignal('')
  const signatureRequired = () => mode() === 'draw' && typed() === ''
  const nameRequired = () => mode() === 'type' && !drawn()
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) =>
        setSubmitted(sent(details.event.target as HTMLFormElement))
      }
    >
      <Tabs.Root class="tabs" value={mode()} onValueChange={(next) => setMode(String(next))}>
        <Tabs.List class="tabs-list" aria-label="How to sign">
          <Tabs.Tab class="tab" value="draw">
            Draw
          </Tabs.Tab>
          <Tabs.Tab class="tab" value="type">
            Type
          </Tabs.Tab>
          <Tabs.Indicator class="tabs-indicator" />
        </Tabs.List>
        <Tabs.Panel class="tabs-panel" value="draw" keepMounted>
          <Field.Root name="signature" class="field">
            <Field.Label>Signature</Field.Label>
            <SignaturePad.Root
              class="signature-pad"
              required={signatureRequired()}
              onValueChange={(value) => setDrawn(value.length > 0)}
            >
              <SignaturePad.Control class="signature-pad-control">
                <SignaturePad.Guide class="signature-pad-guide">×</SignaturePad.Guide>
                <SignaturePad.Strokes />
              </SignaturePad.Control>
              <SignaturePad.Undo class="button signature-pad-button">Undo</SignaturePad.Undo>
              <SignaturePad.Redo class="button signature-pad-button">Redo</SignaturePad.Redo>
              <SignaturePad.Clear class="button signature-pad-button">Clear</SignaturePad.Clear>
            </SignaturePad.Root>
            <Field.Error class="error" match="valueMissing">
              Sign here, or type your name instead.
            </Field.Error>
          </Field.Root>
        </Tabs.Panel>
        <Tabs.Panel class="tabs-panel" value="type" keepMounted>
          <Field.Root name="typedName" class="field">
            <Field.Label>Full name</Field.Label>
            <Field.Control
              class="input"
              autocomplete="name"
              required={nameRequired()}
              value={typed()}
              onValueChange={(next) => setTyped(String(next))}
            />
            <Field.Description class="muted">
              Your typed name signs the form as a drawn signature would.
            </Field.Description>
            <Field.Error class="error" match="valueMissing">
              Type your name, or draw your signature instead.
            </Field.Error>
          </Field.Root>
        </Tabs.Panel>
      </Tabs.Root>
      <button class="button" type="submit">
        Sign
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
