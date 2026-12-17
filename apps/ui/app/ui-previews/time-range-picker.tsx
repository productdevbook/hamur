import {
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
} from '@hamur/ui/react/time-range-picker'

export default function TimeRangePickerDemo() {
  return (
    <TimeRangePicker defaultValue={{ start: '09:00', end: '17:30' }}>
      <TimeRangePickerControl aria-label="Shift hours">
        <TimeRangePickerInput type="start" />
        <TimeRangePickerSeparator />
        <TimeRangePickerInput type="end" />
        <TimeRangePickerClear />
        <TimeRangePickerTrigger />
      </TimeRangePickerControl>
      <TimeRangePickerPortal>
        <TimeRangePickerPositioner>
          <TimeRangePickerPopup>
            <TimeRangePickerList step={1800} />
          </TimeRangePickerPopup>
        </TimeRangePickerPositioner>
      </TimeRangePickerPortal>
    </TimeRangePicker>
  )
}
