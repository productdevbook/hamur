import {
  DatePicker,
  DatePickerCalendar,
  DatePickerClear,
  DatePickerControl,
  DatePickerInput,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerTrigger,
} from '@/components/ui/date-picker'

export default function DatePickerDemo() {
  return (
    <DatePicker>
      <DatePickerControl aria-label="Date of birth" className="w-[212px]">
        <DatePickerInput />
        <DatePickerClear />
        <DatePickerTrigger />
      </DatePickerControl>
      <DatePickerPortal>
        <DatePickerPositioner>
          <DatePickerPopup>
            <DatePickerCalendar />
          </DatePickerPopup>
        </DatePickerPositioner>
      </DatePickerPortal>
    </DatePicker>
  )
}
