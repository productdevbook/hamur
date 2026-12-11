<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { Switch } from '@hamur/ui-svelte/switch'
  import { play } from './_play'

  let values = $state<unknown>(null)
</script>

<Form class="stack" {...play('Form', { onFormSubmit: (next: unknown) => (values = next) })}>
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
  <button class="button" type="submit">Subscribe</button>
  {#if values}
    <pre class="output">{JSON.stringify(values)}</pre>
  {/if}
</Form>
