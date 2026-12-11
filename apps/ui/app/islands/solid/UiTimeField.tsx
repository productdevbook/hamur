import { TimeField, TimeFieldClear, TimeFieldInput } from '@hamur/ui/solid/time-field'
import { Field, FieldLabel } from '@hamur/ui/solid/field'

// shadcn has no Time Field; its box is the Input's, its segments the text inside.
export default function TimeFieldDemo() {
  return (
    <Field>
      <FieldLabel>Start time</FieldLabel>
      <TimeField defaultValue="14:30" hourCycle={12}>
        <TimeFieldInput />
        <TimeFieldClear />
      </TimeField>
    </Field>
  )
}
