<script lang="ts">
  import { Field } from '../../../src/field'
  import { WeekCalendar } from '../../../src/week-calendar'
  import WeekDays from '../../fixtures/WeekDays.svelte'
</script>

<Field.Root name="week">
  <Field.Label>Reporting week</Field.Label>
  <WeekCalendar.Root today="2026-11-11" defaultValue="2026-11-11" required>
    <WeekCalendar.PrevButton />
    <WeekCalendar.Heading />
    <WeekCalendar.NextButton />
    <WeekDays />
  </WeekCalendar.Root>
</Field.Root>
