<script lang="ts">
  import { Field } from '../../../src/field'
  import { MonthField } from '../../../src/month-field'
</script>

<!-- A Field with a default value: the server render carries the filled state (no hydration diff). -->
<Field.Root name="expiry">
  <Field.Label>Expiry</Field.Label>
  <MonthField.Root defaultValue="2027-03" min="2026-11" required autoComplete="cc-exp">
    <MonthField.Input />
    <MonthField.Clear />
  </MonthField.Root>
</Field.Root>
