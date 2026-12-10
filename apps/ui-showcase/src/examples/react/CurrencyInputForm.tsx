import * as React from 'react'
import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { play } from '../play'

export default function CurrencyInputFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="amount" className="field">
        <Field.Label>Amount</Field.Label>
        <CurrencyInput.Root
          className="currency-input"
          currency="USD"
          locale="en-US"
          min="0"
          max="5000"
          defaultValue="250"
          required
          {...play('Root')}
        >
          <CurrencyInput.Input
            className="input currency-input-input"
            autoComplete="transaction-amount"
            {...play('Input')}
          />
        </CurrencyInput.Root>
        <Field.Description className="muted">Up to $5,000.00.</Field.Description>
        <Field.Error className="error" match="valueMissing">
          Enter an amount.
        </Field.Error>
        <Field.Error className="error" match="rangeOverflow">
          Enter at most $5,000.00.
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
