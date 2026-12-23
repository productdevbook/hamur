import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { PaymentCard } from '@hamur/ui-solid/payment-card'

export default function PaymentCardFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted(String(new FormData(form).get('card-number')).slice(-4))
      }}
    >
      <p class="muted">
        Naming the fields sends the card details to your server. Try 4111 1111 1111 1111.
      </p>
      <fieldset class="payment-card-group">
        <legend>Payment card</legend>
        <PaymentCard.Root
          class="payment-card"
          acceptedBrands={['visa', 'mastercard', 'american-express']}
        >
          <Field.Root name="card-number" class="field" validationMode="onBlur">
            <Field.Label>Card number</Field.Label>
            <PaymentCard.Number class="input" required />
            <Field.Description class="muted">
              Visa, Mastercard or American Express.
            </Field.Description>
            <Field.Error class="error" match="valueMissing">
              Enter the card number.
            </Field.Error>
            <Field.Error class="error" match="patternMismatch">
              Enter the whole card number.
            </Field.Error>
            <Field.Error class="error" match="customError" />
          </Field.Root>
          <div class="payment-card-row">
            <Field.Root name="card-expiry" class="field" validationMode="onBlur">
              <Field.Label>Expiry date (MM/YY)</Field.Label>
              <PaymentCard.Expiry class="input" required />
              <Field.Description class="muted">As printed on the card.</Field.Description>
              <Field.Error class="error" match="valueMissing">
                Enter the expiry date.
              </Field.Error>
              <Field.Error class="error" match="patternMismatch">
                Enter the month and the year.
              </Field.Error>
              <Field.Error class="error" match="customError" />
            </Field.Root>
            <Field.Root name="card-cvc" class="field" validationMode="onBlur">
              <Field.Label>Security code</Field.Label>
              <PaymentCard.Cvc class="input" required />
              <Field.Description class="muted">3 or 4 digits.</Field.Description>
              <Field.Error class="error" match="valueMissing">
                Enter the security code.
              </Field.Error>
              <Field.Error class="error" match="patternMismatch">
                Enter the whole code.
              </Field.Error>
              <Field.Error class="error" match="customError" />
            </Field.Root>
          </div>
          <Field.Root name="card-name" class="field">
            <Field.Label>Name on card</Field.Label>
            <Field.Control class="input" autocomplete="cc-name" />
          </Field.Root>
        </PaymentCard.Root>
      </fieldset>
      <div class="row">
        <button class="button" type="submit">
          Pay
        </button>
        <button class="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      <Show when={submitted()}>
        <p class="output">Card ending in {submitted()} submitted.</p>
      </Show>
    </Form>
  )
}
