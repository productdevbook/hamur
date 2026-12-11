import { DateField } from '@hamur/ui-solid/date-field'
import { Field } from '@hamur/ui-solid/field'

export default function DateFieldAutoAdvanceOffExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Start date</Field.Label>
      <DateField.Root class="date-field" locale="en-US" today="2026-11-07" autoAdvance={false}>
        <DateField.Input class="date-field-input" />
      </DateField.Root>
      <Field.Description class="muted">
        Focus stays on a part when it is full. Press Tab or the right arrow to move on.
      </Field.Description>
    </Field.Root>
  )
}
