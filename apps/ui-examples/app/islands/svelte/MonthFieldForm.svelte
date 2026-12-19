<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { MonthField } from '@hamur/ui-svelte/month-field'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="expiry" class="field">
    <Field.Label>Card expiry</Field.Label>
    <MonthField.Root class="date-field" locale="en-US" today="2026-11-07" required>
      <MonthField.Input class="date-field-input" />
    </MonthField.Root>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Pay</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
