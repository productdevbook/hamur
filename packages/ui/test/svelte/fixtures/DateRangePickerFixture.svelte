<script lang="ts">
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
  } from '../../../svelte/date-range-picker'

  let {
    onValueChange,
    class: className,
  }: { onValueChange?: (value: unknown) => void; class?: string } = $props()
</script>

<DateRangePicker locale="en-US" today="2026-11-07" {onValueChange}>
  <DateRangePickerControl aria-label="Stay" class={className}>
    <DateRangePickerInput type="start" />
    <DateRangePickerSeparator />
    <DateRangePickerInput type="end" />
    <DateRangePickerClear />
    <DateRangePickerTrigger />
  </DateRangePickerControl>
  <DateRangePickerPortal>
    <DateRangePickerPositioner>
      <DateRangePickerPopup>
        <DateRangePickerCalendar />
      </DateRangePickerPopup>
    </DateRangePickerPositioner>
  </DateRangePickerPortal>
</DateRangePicker>
