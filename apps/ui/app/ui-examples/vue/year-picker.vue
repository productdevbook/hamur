<script setup lang="ts">
import {
  YearPicker,
  YearPickerCalendar,
  YearPickerClear,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerTrigger,
} from '@/components/ui/year-picker'
</script>

<template>
  <YearPicker today="2026-11-07" locale="en-US">
    <YearPickerControl aria-label="Graduation year">
      <YearPickerInput />
      <YearPickerClear />
      <YearPickerTrigger />
    </YearPickerControl>
    <YearPickerPortal>
      <YearPickerPositioner>
        <YearPickerPopup>
          <YearPickerCalendar />
        </YearPickerPopup>
      </YearPickerPositioner>
    </YearPickerPortal>
  </YearPicker>
</template>
