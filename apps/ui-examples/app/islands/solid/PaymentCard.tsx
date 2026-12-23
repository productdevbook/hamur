import { Field } from '@hamur/ui-solid/field'
import { PaymentCard } from '@hamur/ui-solid/payment-card'
import { play } from './_play'

export default function PaymentCardExample() {
  return (
    <fieldset class="payment-card-group">
      <legend>Payment card</legend>
      <PaymentCard.Root class="payment-card" {...play('Root')}>
        <Field.Root class="field" validationMode="onBlur">
          <Field.Label>Card number</Field.Label>
          <PaymentCard.Number class="input" {...play('Number')} />
          <Field.Description class="muted payment-card-brand-line">
            <PaymentCard.Brand />
          </Field.Description>
          <Field.Error class="error" match="patternMismatch">
            Enter the whole card number.
          </Field.Error>
          <Field.Error class="error" match="customError" />
        </Field.Root>
        <div class="payment-card-row">
          <Field.Root class="field" validationMode="onBlur">
            <Field.Label>Expiry date (MM/YY)</Field.Label>
            <PaymentCard.Expiry class="input" {...play('Expiry')} />
            <Field.Description class="muted">As printed on the card.</Field.Description>
            <Field.Error class="error" match="patternMismatch">
              Enter the month and the year.
            </Field.Error>
            <Field.Error class="error" match="customError" />
          </Field.Root>
          <Field.Root class="field" validationMode="onBlur">
            <Field.Label>Security code</Field.Label>
            <PaymentCard.Cvc class="input" {...play('Cvc')} />
            <Field.Description class="muted">3 or 4 digits.</Field.Description>
            <Field.Error class="error" match="patternMismatch">
              Enter the whole code.
            </Field.Error>
            <Field.Error class="error" match="customError" />
          </Field.Root>
        </div>
        <Field.Root class="field">
          <Field.Label>Name on card</Field.Label>
          <Field.Control class="input" autocomplete="cc-name" />
        </Field.Root>
      </PaymentCard.Root>
    </fieldset>
  )
}
