<script lang="ts">
  import { DateTimeField } from '@hamur/ui-svelte/date-time-field'
  import { Field } from '@hamur/ui-svelte/field'

  let value = $state<string | null>(null)
</script>

<Field.Root class="field">
  <Field.Label>Departure</Field.Label>
  <DateTimeField.Root
    class="date-field"
    locale="en-GB"
    today="2026-11-07"
    hourCycle={24}
    granularity="second"
    onValueChange={(next: string | null) => (value = next)}
  >
    <DateTimeField.Input class="date-field-input" />
    <DateTimeField.Clear class="date-field-clear">×</DateTimeField.Clear>
  </DateTimeField.Root>
  <p class="muted">Value: {value ?? 'none'}</p>
</Field.Root>
