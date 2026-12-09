import { Field, FieldLabel } from '@/components/ui/field'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '@/components/ui/week-picker'

export default function WeekPickerDemo() {
  return (
    <Field className="w-64">
      <FieldLabel>Reporting week</FieldLabel>
      <WeekPicker locale="en-US" today="2026-11-11" defaultValue="2026-11-11">
        <WeekPickerTrigger />
        <WeekPickerPortal>
          <WeekPickerPositioner>
            <WeekPickerPopup>
              <WeekPickerCalendar />
            </WeekPickerPopup>
          </WeekPickerPositioner>
        </WeekPickerPortal>
      </WeekPicker>
    </Field>
  )
}
