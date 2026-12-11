import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from './_play'

export default function MaskedInputFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="phone" className="field">
        <Field.Label>Phone number</Field.Label>
        <MaskedInput.Root
          className="masked-input"
          mask="(999) 999-9999"
          defaultValue="2125550123"
          required
          {...play('Root')}
        >
          <MaskedInput.Input
            className="input masked-input-input"
            autoComplete="tel-national"
            {...play('Input')}
          />
          <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
        </MaskedInput.Root>
        <Field.Description className="muted">10 digits, area code first.</Field.Description>
        <Field.Error className="error" match="valueMissing">
          Enter a phone number.
        </Field.Error>
        <Field.Error className="error" match="patternMismatch">
          Enter all 10 digits.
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
