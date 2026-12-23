import { Field } from '@hamur/ui-react/field'
import { PaymentCard } from '@hamur/ui-react/payment-card'
import { play } from './_play'

export default function PaymentCardExample() {
  return (
    <fieldset className="payment-card-group">
      <legend>Payment card</legend>
      <PaymentCard.Root className="payment-card" {...play('Root')}>
        <Field.Root className="field" validationMode="onBlur">
          <Field.Label>Card number</Field.Label>
          <PaymentCard.Number className="input" {...play('Number')} />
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
            <PaymentCard.Expiry className="input" {...play('Expiry')} />
            <Field.Description className="muted">As printed on the card.</Field.Description>
            <Field.Error className="error" match="patternMismatch">
              Enter the month and the year.
            </Field.Error>
            <Field.Error className="error" match="customError" />
          </Field.Root>
          <Field.Root className="field" validationMode="onBlur">
            <Field.Label>Security code</Field.Label>
            <PaymentCard.Cvc className="input" {...play('Cvc')} />
            <Field.Description className="muted">3 or 4 digits.</Field.Description>
            <Field.Error className="error" match="patternMismatch">
              Enter the whole code.
            </Field.Error>
            <Field.Error className="error" match="customError" />
          </Field.Root>
        </div>
        <Field.Root className="field">
          <Field.Label>Name on card</Field.Label>
          <Field.Control className="input" autoComplete="cc-name" />
        </Field.Root>
      </PaymentCard.Root>
    </fieldset>
  )
}
