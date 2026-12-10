<script setup lang="ts">
import {
  MonthRangePicker,
  MonthRangePickerCalendar,
  MonthRangePickerClear,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerPopup,
  MonthRangePickerPortal,
  MonthRangePickerPositioner,
  MonthRangePickerSeparator,
  MonthRangePickerTrigger,
} from '@/components/ui/month-range-picker'
</script>

<template>
  <MonthRangePicker today="2026-11-07" locale="en-US">
    <MonthRangePickerControl aria-label="Reporting period">
      <MonthRangePickerInput type="start" />
      <MonthRangePickerSeparator />
      <MonthRangePickerInput type="end" />
      <MonthRangePickerClear />
      <MonthRangePickerTrigger />
    </MonthRangePickerControl>
    <MonthRangePickerPortal>
      <MonthRangePickerPositioner>
        <MonthRangePickerPopup>
          <MonthRangePickerCalendar />
        </MonthRangePickerPopup>
      </MonthRangePickerPositioner>
    </MonthRangePickerPortal>
  </MonthRangePicker>
</template>
