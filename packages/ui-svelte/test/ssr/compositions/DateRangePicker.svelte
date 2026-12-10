<script lang="ts">
  import { DateRangePicker } from '../../../src/date-range-picker'
  import { Field } from '../../../src/field'
</script>

<!-- Both inputs and their hidden inputs (`stay-start`, `stay-end`) carry the value on the server. -->
<Field.Root name="stay">
  <Field.Label>Stay</Field.Label>
  <DateRangePicker.Root defaultValue={{ start: '2026-11-07', end: '2026-11-12' }} today="2026-11-07">
    <DateRangePicker.Control>
      <DateRangePicker.Input type="start" />
      <DateRangePicker.Separator>–</DateRangePicker.Separator>
      <DateRangePicker.Input type="end" />
      <DateRangePicker.Clear />
      <DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
    </DateRangePicker.Control>
  </DateRangePicker.Root>
</Field.Root>
