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
  } from '@hamur/ui/svelte/date-range-picker/index.js'
</script>

<DateRangePicker views={['day', 'month', 'year']} today="2026-11-07" visibleMonths={2}>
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
        <DateRangePickerCalendar views months={2} />
      </DateRangePickerPopup>
    </DateRangePickerPositioner>
  </DateRangePickerPortal>
</DateRangePicker>
