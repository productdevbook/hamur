import { Field, FieldLabel } from '@hamur/ui/solid/field'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '@hamur/ui/solid/week-picker'

export default function WeekPickerDemo() {
  return (
    <Field class="w-64">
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
