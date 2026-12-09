import { createSignal, Show } from 'solid-js'
import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { play } from '../play'

export default function CurrencyInputFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="amount" class="field">
        <Field.Label>Amount</Field.Label>
        <CurrencyInput.Root
          class="currency-input"
          currency="USD"
          locale="en-US"
          min="0"
          max="5000"
          defaultValue="250"
          required
          {...play('Root')}
        >
          <CurrencyInput.Input
            class="input currency-input-input"
            autoComplete="transaction-amount"
            {...play('Input')}
          />
        </CurrencyInput.Root>
        <Field.Description class="muted">Up to $5,000.00.</Field.Description>
        <Field.Error class="error" match="valueMissing">
          Enter an amount.
        </Field.Error>
        <Field.Error class="error" match="rangeOverflow">
          Enter at most $5,000.00.
        </Field.Error>
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Send
        </button>
        <button class="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
