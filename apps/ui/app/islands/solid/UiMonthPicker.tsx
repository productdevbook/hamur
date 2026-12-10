import {
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerClear,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerTrigger,
} from '@hamur/ui/solid/month-picker'

export default function MonthPickerDemo() {
  return (
    <MonthPicker today="2026-11-07" locale="en-US">
      <MonthPickerControl aria-label="Billing month">
        <MonthPickerInput />
        <MonthPickerClear />
        <MonthPickerTrigger />
      </MonthPickerControl>
      <MonthPickerPortal>
        <MonthPickerPositioner>
          <MonthPickerPopup>
            <MonthPickerCalendar />
          </MonthPickerPopup>
        </MonthPickerPositioner>
      </MonthPickerPortal>
    </MonthPicker>
  )
}
