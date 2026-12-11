import { DateField } from '@hamur/ui-solid/date-field'
import { Field } from '@hamur/ui-solid/field'

export default function DateFieldLimitsExample() {
  return (
    <Field.Root class="field" validationMode="onChange">
      <Field.Label>Appointment</Field.Label>
      <DateField.Root
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        min="2026-11-03"
        max="2026-12-18"
      >
        <DateField.Input class="date-field-input" />
      </DateField.Root>
      <Field.Description class="muted">From November 3 to December 18, 2026.</Field.Description>
      <Field.Error class="error" match="rangeUnderflow">
        The first free day is November 3.
      </Field.Error>
      <Field.Error class="error" match="rangeOverflow">
        The last free day is December 18.
      </Field.Error>
    </Field.Root>
  )
}
