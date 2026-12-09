<script lang="ts">
  import { Field } from '../../../src/field'
  import { WeekPicker } from '../../../src/week-picker'
</script>

<Field.Root name="week">
  <Field.Label>Reporting week</Field.Label>
  <WeekPicker.Root defaultValue="2026-11-11" today="2026-11-11" required>
    <WeekPicker.Trigger><WeekPicker.Value /></WeekPicker.Trigger>
  </WeekPicker.Root>
</Field.Root>
