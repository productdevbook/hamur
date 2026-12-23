import { createSignal, Show } from 'solid-js'
import { DurationField } from '@hamur/ui-solid/duration-field'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

export default function DurationFieldFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="shift" class="field">
        <Field.Label>Shift length (at most 12 hours)</Field.Label>
        <DurationField.Root class="duration-box" max="PT12H" required>
          <DurationField.Input class="duration-box-input" />
        </DurationField.Root>
        <Field.Error class="duration-error" />
      </Field.Root>
      <button class="button" type="submit">
        Save
      </button>
      <Show when={submitted()}>
        <pre class="duration-result">{submitted()}</pre>
      </Show>
    </Form>
  )
}
