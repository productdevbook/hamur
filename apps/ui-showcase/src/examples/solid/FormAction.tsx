import { createSignal } from 'solid-js'
import { Button } from '@hamur/ui-solid/button'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { play } from '../play'

export default function FormActionExample() {
  const [serverErrors, setServerErrors] = createSignal<Record<string, string>>({})
  const [loading, setLoading] = createSignal(false)
  const onSubmit = async (values: Record<string, unknown>) => {
    setLoading(true)
    setServerErrors((await submitForm(values)).serverErrors ?? {})
    setLoading(false)
  }
  return (
    <Form class="stack" errors={serverErrors()} {...play('Form', { onFormSubmit: onSubmit })}>
      <Field.Root name="username" class="field">
        <Field.Label>Username</Field.Label>
        <Field.Control
          class="input"
          type="text"
          autocomplete="username"
          required
          defaultValue="admin"
          placeholder="e.g. alice132"
        />
        <Field.Error class="error" />
      </Field.Root>
      <Button class="button" type="submit" disabled={loading()} focusableWhenDisabled>
        Submit
      </Button>
    </Form>
  )
}

// The server's answer, mimicked: a delay, then an error for some names.
async function submitForm(values: Record<string, unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  const username = values.username as string
  if (username === 'admin') {
    return { serverErrors: { username: "'admin' is reserved for system use" } }
  }
  // 50% chance the username is taken.
  if (Math.random() > 0.5) {
    return { serverErrors: { username: `${username} is unavailable` } }
  }
  return {}
}
