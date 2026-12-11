import { DateField } from '@hamur/ui-react/date-field'
import { Field } from '@hamur/ui-react/field'

export default function DateFieldBirthdayExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Birthday</Field.Label>
      {/* autoComplete="bday" puts bday-month, bday-day and bday-year on the segments (WCAG 1.3.5). */}
      <DateField.Root className="date-field" locale="en-US" today="2026-11-07" autoComplete="bday">
        <DateField.Input className="date-field-input" />
      </DateField.Root>
    </Field.Root>
  )
}
