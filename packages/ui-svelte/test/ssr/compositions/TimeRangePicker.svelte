<script lang="ts">
  import { Field } from '../../../src/field'
  import { TimeRangePicker } from '../../../src/time-range-picker'
</script>

<!-- Both inputs and their hidden inputs (`shift-start`, `shift-end`) carry the value on the server. -->
<Field.Root name="shift">
  <Field.Label>Shift</Field.Label>
  <TimeRangePicker.Root defaultValue={{ start: '09:00', end: '17:00' }} locale="en-US" now="09:00">
    <TimeRangePicker.Control>
      <TimeRangePicker.Input type="start" />
      <TimeRangePicker.Separator>–</TimeRangePicker.Separator>
      <TimeRangePicker.Input type="end" />
      <TimeRangePicker.Clear />
      <TimeRangePicker.Trigger>Open</TimeRangePicker.Trigger>
    </TimeRangePicker.Control>
  </TimeRangePicker.Root>
</Field.Root>
