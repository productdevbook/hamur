import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { PaymentCard } from '@hamur/ui-react/payment-card'

export default function PaymentCardAutoAdvanceExample() {
  const [amex, setAmex] = React.useState(false)
  const codeHint = amex
    ? 'On the front of the card, 4 digits.'
    : 'On the back of the card, 3 digits.'
  return (
    <div className="stack">
      <p className="muted">
        Focus moves on once a field is full. Backspace in an empty field goes back.
      </p>
      <fieldset className="payment-card-group">
        <legend>Payment card</legend>
        <PaymentCard.Root
          className="payment-card"
          autoAdvance
          onBrandChange={(brand) => setAmex(brand === 'american-express')}
        >
          <Field.Root className="field" validationMode="onBlur">
            <Field.Label>Card number</Field.Label>
            <PaymentCard.Number className="input" />
            <Field.Description className="muted payment-card-brand-line">
              <PaymentCard.Brand />
            </Field.Description>
            <Field.Error className="error" match="patternMismatch">
              Enter the whole card number.
            </Field.Error>
            <Field.Error className="error" match="customError" />
          </Field.Root>
          <div className="payment-card-row">
            <Field.Root className="field" validationMode="onBlur">
              <Field.Label>Expiry date (MM/YY)</Field.Label>
              <PaymentCard.Expiry className="input" />
              <Field.Description className="muted">As printed on the card.</Field.Description>
              <Field.Error className="error" match="patternMismatch">
                Enter the month and the year.
              </Field.Error>
              <Field.Error className="error" match="customError" />
            </Field.Root>
            <Field.Root className="field" validationMode="onBlur">
              <Field.Label>Security code</Field.Label>
              <PaymentCard.Cvc className="input" />
              <Field.Description className="muted">{codeHint}</Field.Description>
              <Field.Error className="error" match="patternMismatch">
                Enter the whole code.
              </Field.Error>
              <Field.Error className="error" match="customError" />
            </Field.Root>
          </div>
        </PaymentCard.Root>
      </fieldset>
    </div>
  )
}
