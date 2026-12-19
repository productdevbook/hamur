import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { MonthField } from '@hamur/ui-solid/month-field'

export default function MonthFieldFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="expiry" class="field">
        <Field.Label>Card expiry</Field.Label>
        <MonthField.Root class="date-field" locale="en-US" today="2026-11-07" required>
          <MonthField.Input class="date-field-input" />
        </MonthField.Root>
        <Field.Error class="error" />
      </Field.Root>
      <button class="button" type="submit">
        Pay
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
