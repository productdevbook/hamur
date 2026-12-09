import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SignaturePad } from '@hamur/ui-react/signature-pad'
import { Tabs } from '@hamur/ui-react/tabs'

function sent(form: HTMLFormElement) {
  return [...new FormData(form)]
    .map(([key, value]) => {
      const text = String(value)
      return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
    })
    .join('&')
}

export default function SignaturePadDrawOrTypeExample() {
  const [mode, setMode] = React.useState('draw')
  const [typed, setTyped] = React.useState('')
  const [drawn, setDrawn] = React.useState(false)
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) =>
        setSubmitted(sent(details.event.target as HTMLFormElement))
      }
    >
      <Tabs.Root className="tabs" value={mode} onValueChange={(next) => setMode(String(next))}>
        <Tabs.List className="tabs-list" aria-label="How to sign">
          <Tabs.Tab className="tab" value="draw">
            Draw
          </Tabs.Tab>
          <Tabs.Tab className="tab" value="type">
            Type
          </Tabs.Tab>
          <Tabs.Indicator className="tabs-indicator" />
        </Tabs.List>
        <Tabs.Panel className="tabs-panel" value="draw" keepMounted>
          <Field.Root name="signature" className="field">
            <Field.Label>Signature</Field.Label>
            <SignaturePad.Root
              className="signature-pad"
              required={mode === 'draw' && typed === ''}
              onValueChange={(value) => setDrawn(value.length > 0)}
            >
              <SignaturePad.Control className="signature-pad-control">
                <SignaturePad.Guide className="signature-pad-guide">×</SignaturePad.Guide>
                <SignaturePad.Strokes />
              </SignaturePad.Control>
              <SignaturePad.Undo className="button signature-pad-button">Undo</SignaturePad.Undo>
              <SignaturePad.Redo className="button signature-pad-button">Redo</SignaturePad.Redo>
              <SignaturePad.Clear className="button signature-pad-button">Clear</SignaturePad.Clear>
            </SignaturePad.Root>
            <Field.Error className="error" match="valueMissing">
              Sign here, or type your name instead.
            </Field.Error>
          </Field.Root>
        </Tabs.Panel>
        <Tabs.Panel className="tabs-panel" value="type" keepMounted>
          <Field.Root name="typedName" className="field">
            <Field.Label>Full name</Field.Label>
            <Field.Control
              className="input"
              autoComplete="name"
              required={mode === 'type' && !drawn}
              value={typed}
              onValueChange={(next) => setTyped(String(next))}
            />
            <Field.Description className="muted">
              Your typed name signs the form as a drawn signature would.
            </Field.Description>
            <Field.Error className="error" match="valueMissing">
              Type your name, or draw your signature instead.
            </Field.Error>
          </Field.Root>
        </Tabs.Panel>
      </Tabs.Root>
      <button className="button" type="submit">
        Sign
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
