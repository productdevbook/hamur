<script lang="ts">
  import { Calendar } from '../../../src/calendar'
  import { DateRangePicker } from '../../../src/date-range-picker'
  import PickerDays from '../../fixtures/PickerDays.svelte'
</script>

<!-- Open from the start with two months. -->
<DateRangePicker.Root
  defaultOpen
  today="2026-11-07"
  defaultValue={{ start: '2026-11-20', end: '2026-12-03' }}
  visibleMonths={2}
>
  <DateRangePicker.Control aria-label="Stay">
    <DateRangePicker.Input type="start" />
    <DateRangePicker.Separator>–</DateRangePicker.Separator>
    <DateRangePicker.Input type="end" />
    <DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
  </DateRangePicker.Control>
  <DateRangePicker.Portal>
    <DateRangePicker.Positioner>
      <DateRangePicker.Popup>
        <DateRangePicker.Calendar>
          <Calendar.PrevButton />
          <Calendar.NextButton />
          {#each [0, 1] as offset (offset)}
            <Calendar.Heading {offset} />
            <PickerDays {offset} />
          {/each}
        </DateRangePicker.Calendar>
      </DateRangePicker.Popup>
    </DateRangePicker.Positioner>
  </DateRangePicker.Portal>
</DateRangePicker.Root>
