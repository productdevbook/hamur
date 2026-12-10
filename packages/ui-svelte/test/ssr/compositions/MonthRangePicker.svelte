<script lang="ts">
  import { Field } from '../../../src/field'
  import { MonthRangePicker } from '../../../src/month-range-picker'
</script>

<!-- Both inputs and their hidden inputs (`season-start`, `season-end`) carry the value on the server. -->
<Field.Root name="season">
  <Field.Label>Season</Field.Label>
  <MonthRangePicker.Root defaultValue={{ start: '2026-10', end: '2027-03' }} today="2026-11-07">
    <MonthRangePicker.Control>
      <MonthRangePicker.Input type="start" />
      <MonthRangePicker.Separator>–</MonthRangePicker.Separator>
      <MonthRangePicker.Input type="end" />
      <MonthRangePicker.Clear />
      <MonthRangePicker.Trigger>Open</MonthRangePicker.Trigger>
    </MonthRangePicker.Control>
  </MonthRangePicker.Root>
</Field.Root>
