<script lang="ts">
  import { DateField } from '../../../src/date-field'
  import { Field } from '../../../src/field'
</script>

<!-- A Field with a default value: the server render carries the filled state (no hydration diff). -->
<Field.Root name="birthday">
  <Field.Label>Birthday</Field.Label>
  <DateField.Root defaultValue="2026-11-07" required autoComplete="bday">
    <DateField.Input />
    <DateField.Clear />
  </DateField.Root>
</Field.Root>
