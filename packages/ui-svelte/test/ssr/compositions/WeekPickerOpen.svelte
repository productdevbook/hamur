<script lang="ts">
  import { WeekCalendar } from '../../../src/week-calendar'
  import { WeekPicker } from '../../../src/week-picker'
  import WeekDays from '../../fixtures/WeekDays.svelte'
</script>

<WeekPicker.Root defaultOpen today="2026-11-11" defaultValue="2026-11-11">
  <WeekPicker.Trigger aria-label="Reporting week"><WeekPicker.Value /></WeekPicker.Trigger>
  <WeekPicker.Portal>
    <WeekPicker.Positioner>
      <WeekPicker.Popup>
        <WeekPicker.Calendar>
          <WeekCalendar.PrevButton />
          <WeekCalendar.Heading />
          <WeekCalendar.NextButton />
          <WeekDays />
        </WeekPicker.Calendar>
        <WeekPicker.Close>Close</WeekPicker.Close>
      </WeekPicker.Popup>
    </WeekPicker.Positioner>
  </WeekPicker.Portal>
</WeekPicker.Root>
