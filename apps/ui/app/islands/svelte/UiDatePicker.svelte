<script lang="ts">
  import {
    DatePicker,
    DatePickerCalendar,
    DatePickerClear,
    DatePickerControl,
    DatePickerInput,
    DatePickerPopup,
    DatePickerPortal,
    DatePickerPositioner,
    DatePickerTrigger,
  } from '@hamur/ui/svelte/date-picker/index.js'
</script>

<DatePicker views={['day', 'month', 'year']} today="2026-11-07">
  <DatePickerControl aria-label="Date" class="w-[212px]">
    <DatePickerInput />
    <DatePickerClear />
    <DatePickerTrigger />
  </DatePickerControl>
  <DatePickerPortal>
    <DatePickerPositioner>
      <DatePickerPopup>
        <DatePickerCalendar views />
      </DatePickerPopup>
    </DatePickerPositioner>
  </DatePickerPortal>
</DatePicker>
