<script lang="ts">
  import { TimeField } from '@hamur/ui-svelte/time-field'
  import { Field } from '@hamur/ui-svelte/field'

  let value = $state<string | null>(null)
</script>

<Field.Root class="field">
  <Field.Label>Lap time</Field.Label>
  <TimeField.Root
    class="date-field"
    locale="en-US"
    today="2026-11-07"
    hourCycle={24}
    granularity="second"
    onValueChange={(next: string | null) => (value = next)}
  >
    <TimeField.Input class="date-field-input" />
  </TimeField.Root>
  <p class="muted">Value: {value ?? 'none'}</p>
</Field.Root>
