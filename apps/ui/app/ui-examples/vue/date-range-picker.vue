<script setup lang="ts">
import {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerPopup,
  DateRangePickerPortal,
  DateRangePickerPositioner,
  DateRangePickerSeparator,
  DateRangePickerTrigger,
} from '@/components/ui/date-range-picker'
</script>

<template>
  <DateRangePicker :visible-months="2">
    <DateRangePickerControl aria-label="Date range">
      <DateRangePickerInput type="start" />
      <DateRangePickerSeparator />
      <DateRangePickerInput type="end" />
      <DateRangePickerClear />
      <DateRangePickerTrigger />
    </DateRangePickerControl>
    <DateRangePickerPortal>
      <DateRangePickerPositioner>
        <DateRangePickerPopup>
          <DateRangePickerCalendar :months="2" />
        </DateRangePickerPopup>
      </DateRangePickerPositioner>
    </DateRangePickerPortal>
  </DateRangePicker>
</template>
