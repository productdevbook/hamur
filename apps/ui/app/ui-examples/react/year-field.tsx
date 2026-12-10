import { YearField, YearFieldClear, YearFieldInput } from '@/components/ui/year-field'
import { Field, FieldLabel } from '@/components/ui/field'

export default function YearFieldDemo() {
  return (
    <Field>
      <FieldLabel>Birth year</FieldLabel>
      <YearField defaultValue="1990" today="2026-11-07" locale="en-US">
        <YearFieldInput />
        <YearFieldClear />
      </YearField>
    </Field>
  )
}
