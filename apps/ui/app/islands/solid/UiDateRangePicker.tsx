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
} from '@hamur/ui/solid/date-range-picker'

export default function DateRangePickerDemo() {
  return (
    <DateRangePicker visibleMonths={2}>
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
  )
}
