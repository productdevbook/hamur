<script lang="ts">
  import {
    YearRangePicker,
    YearRangePickerCalendar,
    YearRangePickerClear,
    YearRangePickerControl,
    YearRangePickerInput,
    YearRangePickerPopup,
    YearRangePickerPortal,
    YearRangePickerPositioner,
    YearRangePickerSeparator,
    YearRangePickerTrigger,
  } from '#lib/components/ui/year-range-picker/index.js'
</script>

<YearRangePicker today="2026-11-07" locale="en-US">
  <YearRangePickerControl aria-label="Seasons">
    <YearRangePickerInput type="start" />
    <YearRangePickerSeparator />
    <YearRangePickerInput type="end" />
    <YearRangePickerClear />
    <YearRangePickerTrigger />
  </YearRangePickerControl>
  <YearRangePickerPortal>
    <YearRangePickerPositioner>
      <YearRangePickerPopup>
        <YearRangePickerCalendar />
      </YearRangePickerPopup>
    </YearRangePickerPositioner>
  </YearRangePickerPortal>
</YearRangePicker>
