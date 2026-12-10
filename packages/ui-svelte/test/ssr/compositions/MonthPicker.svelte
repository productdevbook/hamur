<script lang="ts">
  import { Field } from '../../../src/field'
  import { MonthPicker } from '../../../src/month-picker'
</script>

<!-- The hidden month input carries the value on the server; the trigger is named by it. -->
<Field.Root name="start">
  <Field.Label>Start month</Field.Label>
  <MonthPicker.Root defaultValue="2026-11" today="2026-11-07" required>
    <MonthPicker.Control>
      <MonthPicker.Input />
      <MonthPicker.Clear />
      <MonthPicker.Trigger>Open</MonthPicker.Trigger>
    </MonthPicker.Control>
  </MonthPicker.Root>
</Field.Root>
