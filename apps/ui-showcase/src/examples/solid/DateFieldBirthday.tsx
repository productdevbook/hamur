import { DateField } from '@hamur/ui-solid/date-field'
import { Field } from '@hamur/ui-solid/field'

export default function DateFieldBirthdayExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Birthday</Field.Label>
      {/* autoComplete="bday" puts bday-month, bday-day and bday-year on the segments (WCAG 1.3.5). */}
      <DateField.Root class="date-field" locale="en-US" today="2026-11-07" autoComplete="bday">
        <DateField.Input class="date-field-input" />
      </DateField.Root>
    </Field.Root>
  )
}
