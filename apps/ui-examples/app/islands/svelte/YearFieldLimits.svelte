<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { YearField } from '@hamur/ui-svelte/year-field'
</script>

<Field.Root class="field" validationMode="onChange">
  <Field.Label>Founding year</Field.Label>
  <YearField.Root class="date-field" locale="en-US" today="2026-11-07" min="1990" max="2026">
    <YearField.Input class="date-field-input" />
    <YearField.Clear class="date-field-clear">×</YearField.Clear>
  </YearField.Root>
  <Field.Description class="muted">From 1990 to 2026.</Field.Description>
  <Field.Error class="error" />
</Field.Root>
