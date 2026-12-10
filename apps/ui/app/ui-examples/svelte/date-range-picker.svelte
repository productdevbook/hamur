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
  } from '#lib/components/ui/date-range-picker/index.js'
</script>

<DateRangePicker today="2026-11-07" visibleMonths={2}>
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
        <DateRangePickerCalendar months={2} />
      </DateRangePickerPopup>
    </DateRangePickerPositioner>
  </DateRangePickerPortal>
</DateRangePicker>
