<script lang="ts">
  import { DurationField } from '@hamur/ui-svelte/duration-field'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="shift" class="field">
    <Field.Label>Shift length (at most 12 hours)</Field.Label>
    <DurationField.Root class="duration-box" max="PT12H" required>
      <DurationField.Input class="duration-box-input" />
    </DurationField.Root>
    <Field.Error class="duration-error" />
  </Field.Root>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="duration-result">{submitted}</pre>
  {/if}
</Form>
