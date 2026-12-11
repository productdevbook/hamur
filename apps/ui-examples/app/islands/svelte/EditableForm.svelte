<script lang="ts">
  import { Editable } from '@hamur/ui-svelte/editable'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { play } from './_play'

  const USERNAME = /^[a-z0-9-]+$/

  let username = $state('')
  let refused = $state('')
  let submitted = $state('')
  function onValueChange(next: string, details: { cancel: () => void }) {
    if (!USERNAME.test(next)) {
      details.cancel()
      refused = 'Use lowercase letters, digits and hyphens.'
      return
    }
    username = next
    refused = ''
  }
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="username" class="field">
    <Field.Label>Username</Field.Label>
    <Editable.Root
      class="editable"
      value={username}
      required
      placeholder="Choose a username"
      {...play('Root', { onValueChange })}
    >
      <Editable.Preview class="editable-preview" {...play('Preview')} />
      <Editable.Input class="editable-input" {...play('Input')} />
    </Editable.Root>
    <Field.Description class="muted">Lowercase letters, digits and hyphens.</Field.Description>
    {#if refused}
      <p class="error">{refused}</p>
    {/if}
    <Field.Error class="error" match="valueMissing">Choose a username.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
