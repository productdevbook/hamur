<script lang="ts">
  import { DatePicker } from '../../../src/date-picker'
  import { Field } from '../../../src/field'
</script>

<!-- A closed picker renders the control only; the Field is filled from the server render. -->
<Field.Root name="due">
  <Field.Label>Due date</Field.Label>
  <DatePicker.Root defaultValue="2026-11-07" today="2026-11-07" required>
    <DatePicker.Control>
      <DatePicker.Input />
      <DatePicker.Clear />
      <DatePicker.Trigger>Open</DatePicker.Trigger>
    </DatePicker.Control>
  </DatePicker.Root>
</Field.Root>
