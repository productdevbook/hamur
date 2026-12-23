import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { PaymentCard } from '@hamur/ui-solid/payment-card'

export default function PaymentCardAutoAdvanceExample() {
  const [amex, setAmex] = createSignal(false)
  const codeHint = () =>
    amex() ? 'On the front of the card, 4 digits.' : 'On the back of the card, 3 digits.'
  return (
    <div class="stack">
      <p class="muted">
        Focus moves on once a field is full. Backspace in an empty field goes back.
      </p>
      <fieldset class="payment-card-group">
        <legend>Payment card</legend>
        <PaymentCard.Root
          class="payment-card"
          autoAdvance
          onBrandChange={(brand) => setAmex(brand === 'american-express')}
        >
          <Field.Root class="field" validationMode="onBlur">
            <Field.Label>Card number</Field.Label>
            <PaymentCard.Number class="input" />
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
              <PaymentCard.Expiry class="input" />
              <Field.Description class="muted">As printed on the card.</Field.Description>
              <Field.Error class="error" match="patternMismatch">
                Enter the month and the year.
              </Field.Error>
              <Field.Error class="error" match="customError" />
            </Field.Root>
            <Field.Root class="field" validationMode="onBlur">
              <Field.Label>Security code</Field.Label>
              <PaymentCard.Cvc class="input" />
              <Field.Description class="muted">{codeHint()}</Field.Description>
              <Field.Error class="error" match="patternMismatch">
                Enter the whole code.
              </Field.Error>
              <Field.Error class="error" match="customError" />
            </Field.Root>
          </div>
        </PaymentCard.Root>
      </fieldset>
    </div>
  )
}
