<script lang="ts">
  import { Calendar } from '../../../src/calendar'
  import { DatePicker } from '../../../src/date-picker'
  import PickerDays from '../../fixtures/PickerDays.svelte'
</script>

<!-- Open from the start: `today` gives the calendar its month on the server. -->
<DatePicker.Root defaultOpen today="2026-11-07" defaultValue="2026-11-10">
  <DatePicker.Control aria-label="Due date">
    <DatePicker.Input />
    <DatePicker.Trigger>Open</DatePicker.Trigger>
  </DatePicker.Control>
  <DatePicker.Portal>
    <DatePicker.Positioner>
      <DatePicker.Popup>
        <DatePicker.Preset value={(today) => today}>Today</DatePicker.Preset>
        <DatePicker.Calendar>
          <Calendar.PrevButton />
          <Calendar.Heading />
          <Calendar.NextButton />
          <PickerDays />
        </DatePicker.Calendar>
        <DatePicker.Close>Close</DatePicker.Close>
      </DatePicker.Popup>
    </DatePicker.Positioner>
  </DatePicker.Portal>
</DatePicker.Root>
