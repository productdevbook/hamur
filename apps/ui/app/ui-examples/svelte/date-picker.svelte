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
  } from '#lib/components/ui/date-picker/index.js'
</script>

<DatePicker today="2026-11-07">
  <DatePickerControl aria-label="Date" class="w-[212px]">
    <DatePickerInput />
    <DatePickerClear />
    <DatePickerTrigger />
  </DatePickerControl>
  <DatePickerPortal>
    <DatePickerPositioner>
      <DatePickerPopup>
        <DatePickerCalendar />
      </DatePickerPopup>
    </DatePickerPositioner>
  </DatePickerPortal>
</DatePicker>
