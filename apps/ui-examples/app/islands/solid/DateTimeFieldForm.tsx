import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { DateTimeField } from '@hamur/ui-solid/date-time-field'

export default function DateTimeFieldFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="starts" class="field">
        <Field.Label>Starts at</Field.Label>
        <DateTimeField.Root class="date-field" locale="en-US" today="2026-11-07" required>
          <DateTimeField.Input class="date-field-input" />
        </DateTimeField.Root>
        <Field.Error class="error" />
      </Field.Root>
      <button class="button" type="submit">
        Save
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
