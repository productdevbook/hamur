import {
  DateTimeField,
  DateTimeFieldClear,
  DateTimeFieldInput,
} from '@hamur/ui/solid/date-time-field'
import { Field, FieldLabel } from '@hamur/ui/solid/field'

// shadcn has no Date Time Field; its box is the Input's, its segments the text inside.
export default function DateTimeFieldDemo() {
  return (
    <Field>
      <FieldLabel>Meeting</FieldLabel>
      <DateTimeField defaultValue="2026-11-07T14:30" hourCycle={12}>
        <DateTimeFieldInput />
        <DateTimeFieldClear />
      </DateTimeField>
    </Field>
  )
}
