<script lang="ts">
  import { DateField } from '@hamur/ui-svelte/date-field'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="due" class="field">
    <Field.Label>Due date</Field.Label>
    <DateField.Root class="date-field" locale="en-US" today="2026-11-07" required>
      <DateField.Input class="date-field-input" />
    </DateField.Root>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
