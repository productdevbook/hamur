<script setup lang="ts">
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
} from '@hamur/ui/vue/date-picker'
</script>

<template>
  <DatePicker>
    <DatePickerControl aria-label="Pick a date" class="w-[212px]">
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
</template>
