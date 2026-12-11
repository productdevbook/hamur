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
} from '@hamur/ui/react/month-range-picker'

export default function MonthRangePickerDemo() {
  return (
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
  )
}
