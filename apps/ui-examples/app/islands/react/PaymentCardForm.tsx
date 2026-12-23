import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { PaymentCard } from '@hamur/ui-react/payment-card'

export default function PaymentCardFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted(String(new FormData(form).get('card-number')).slice(-4))
      }}
    >
      <p className="muted">
        Naming the fields sends the card details to your server. Try 4111 1111 1111 1111.
      </p>
      <fieldset className="payment-card-group">
        <legend>Payment card</legend>
        <PaymentCard.Root
          className="payment-card"
          acceptedBrands={['visa', 'mastercard', 'american-express']}
        >
          <Field.Root name="card-number" className="field" validationMode="onBlur">
            <Field.Label>Card number</Field.Label>
            <PaymentCard.Number className="input" required />
            <Field.Description className="muted">
              Visa, Mastercard or American Express.
            </Field.Description>
            <Field.Error className="error" match="valueMissing">
              Enter the card number.
            </Field.Error>
            <Field.Error className="error" match="patternMismatch">
              Enter the whole card number.
            </Field.Error>
            <Field.Error className="error" match="customError" />
          </Field.Root>
          <div className="payment-card-row">
            <Field.Root name="card-expiry" className="field" validationMode="onBlur">
              <Field.Label>Expiry date (MM/YY)</Field.Label>
              <PaymentCard.Expiry className="input" required />
              <Field.Description className="muted">As printed on the card.</Field.Description>
              <Field.Error className="error" match="valueMissing">
                Enter the expiry date.
              </Field.Error>
              <Field.Error className="error" match="patternMismatch">
                Enter the month and the year.
              </Field.Error>
              <Field.Error className="error" match="customError" />
            </Field.Root>
            <Field.Root name="card-cvc" className="field" validationMode="onBlur">
              <Field.Label>Security code</Field.Label>
              <PaymentCard.Cvc className="input" required />
              <Field.Description className="muted">3 or 4 digits.</Field.Description>
              <Field.Error className="error" match="valueMissing">
                Enter the security code.
              </Field.Error>
              <Field.Error className="error" match="patternMismatch">
                Enter the whole code.
              </Field.Error>
              <Field.Error className="error" match="customError" />
            </Field.Root>
          </div>
          <Field.Root name="card-name" className="field">
            <Field.Label>Name on card</Field.Label>
            <Field.Control className="input" autoComplete="cc-name" />
          </Field.Root>
        </PaymentCard.Root>
      </fieldset>
      <div className="row">
        <button className="button" type="submit">
          Pay
        </button>
        <button className="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      {submitted ? <p className="output">Card ending in {submitted} submitted.</p> : null}
    </Form>
  )
}
