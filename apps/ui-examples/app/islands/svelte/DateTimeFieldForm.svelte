<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { DateTimeField } from '@hamur/ui-svelte/date-time-field'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="starts" class="field">
    <Field.Label>Starts at</Field.Label>
    <DateTimeField.Root class="date-field" locale="en-US" today="2026-11-07" required>
      <DateTimeField.Input class="date-field-input" />
    </DateTimeField.Root>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
