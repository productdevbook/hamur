import {
  DateTimeField,
  DateTimeFieldClear,
  DateTimeFieldInput,
} from '@/components/ui/date-time-field'
import { Field, FieldLabel } from '@/components/ui/field'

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
