import { MonthField, MonthFieldClear, MonthFieldInput } from '@hamur/ui/solid/month-field'
import { Field, FieldLabel } from '@hamur/ui/solid/field'

export default function MonthFieldDemo() {
  return (
    <Field>
      <FieldLabel>Card expiry</FieldLabel>
      <MonthField defaultValue="2028-04" today="2026-11-07" locale="en-US">
        <MonthFieldInput />
        <MonthFieldClear />
      </MonthField>
    </Field>
  )
}
