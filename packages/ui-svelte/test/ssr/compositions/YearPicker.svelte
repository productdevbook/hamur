<script lang="ts">
  import { Field } from '../../../src/field'
  import { YearPicker } from '../../../src/year-picker'
</script>

<!-- The hidden number input carries the value on the server; the trigger is named by it. -->
<Field.Root name="founded">
  <Field.Label>Founded</Field.Label>
  <YearPicker.Root defaultValue="1998" today="2026-11-07">
    <YearPicker.Control>
      <YearPicker.Input />
      <YearPicker.Clear />
      <YearPicker.Trigger>Open</YearPicker.Trigger>
    </YearPicker.Control>
  </YearPicker.Root>
</Field.Root>
