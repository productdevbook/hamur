import { DateField, DateFieldClear, DateFieldInput } from '@hamur/ui/solid/date-field'
import { Field, FieldLabel } from '@hamur/ui/solid/field'

// shadcn has no Date Field; its box is the Input's, its segments the text inside.
export default function DateFieldDemo() {
  return (
    <Field>
      <FieldLabel>Due date</FieldLabel>
      <DateField defaultValue="2026-11-07">
        <DateFieldInput />
        <DateFieldClear />
      </DateField>
    </Field>
  )
}
