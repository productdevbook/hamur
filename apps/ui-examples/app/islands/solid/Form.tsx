import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { Switch } from '@hamur/ui-solid/switch'
import { play } from './_play'

export default function FormExample() {
  const [values, setValues] = createSignal<unknown>(null)
  return (
    <Form class="stack" {...play('Form', { onFormSubmit: (next: unknown) => setValues(next) })}>
      <Field.Root name="name" class="field">
        <Field.Label>Name</Field.Label>
        <Field.Control class="input" required placeholder="Ada Lovelace" />
        <Field.Error class="error" />
      </Field.Root>
      <Field.Root name="news" class="field">
        <Field.Label class="row">
          <Switch.Root class="switch">
            <Switch.Thumb class="thumb" />
          </Switch.Root>
          Send me the newsletter
        </Field.Label>
      </Field.Root>
      <button class="button" type="submit">
        Subscribe
      </button>
      <Show when={values()}>
        <pre class="output">{JSON.stringify(values())}</pre>
      </Show>
    </Form>
  )
}
