import {
  TimePicker,
  TimePickerClear,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerTrigger,
} from '@hamur/ui/react/time-picker'

export default function TimePickerDemo() {
  return (
    <TimePicker defaultValue="09:30" min="07:00" max="20:00">
      <TimePickerControl aria-label="Start time">
        <TimePickerInput />
        <TimePickerClear />
        <TimePickerTrigger />
      </TimePickerControl>
      <TimePickerPortal>
        <TimePickerPositioner>
          <TimePickerPopup>
            <TimePickerList step={900} />
          </TimePickerPopup>
        </TimePickerPositioner>
      </TimePickerPortal>
    </TimePicker>
  )
}
