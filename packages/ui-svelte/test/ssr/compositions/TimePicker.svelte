<script lang="ts">
  import { Field } from '../../../src/field'
  import { TimePicker } from '../../../src/time-picker'
</script>

<!-- The hidden time input carries the value on the server; the trigger is named by it. -->
<Field.Root name="start">
  <Field.Label>Start time</Field.Label>
  <TimePicker.Root defaultValue="09:30" locale="en-US" now="09:00" required>
    <TimePicker.Control>
      <TimePicker.Input />
      <TimePicker.Clear />
      <TimePicker.Trigger>Open</TimePicker.Trigger>
    </TimePicker.Control>
  </TimePicker.Root>
</Field.Root>
