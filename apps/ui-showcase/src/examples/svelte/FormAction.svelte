<script lang="ts">
  import { Button } from '@hamur/ui-svelte/button'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { play } from '../play'

  let serverErrors = $state<Record<string, string>>({})
  let loading = $state(false)

  async function onSubmit(values: Record<string, unknown>) {
    loading = true
    serverErrors = (await submitForm(values)).serverErrors ?? {}
    loading = false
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
</script>

<Form class="stack" errors={serverErrors} {...play('Form', { onFormSubmit: onSubmit })}>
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
  <Button class="button" type="submit" disabled={loading} focusableWhenDisabled>Submit</Button>
</Form>
