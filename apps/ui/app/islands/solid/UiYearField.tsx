import { YearField, YearFieldClear, YearFieldInput } from '@hamur/ui/solid/year-field'
import { Field, FieldLabel } from '@hamur/ui/solid/field'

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
