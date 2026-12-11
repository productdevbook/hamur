import { createSignal, Show } from 'solid-js'
import { DateField } from '@hamur/ui-solid/date-field'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

export default function DateFieldFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="due" class="field">
        <Field.Label>Due date</Field.Label>
        <DateField.Root class="date-field" locale="en-US" today="2026-11-07" required>
          <DateField.Input class="date-field-input" />
        </DateField.Root>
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
