import { DateField, DateFieldClear, DateFieldInput } from '@/components/ui/date-field'
import { Field, FieldLabel } from '@/components/ui/field'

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
