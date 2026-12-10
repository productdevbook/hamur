import { DateField } from '@hamur/ui-react/date-field'
import { Field } from '@hamur/ui-react/field'

export default function DateFieldAutoAdvanceOffExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Start date</Field.Label>
      <DateField.Root className="date-field" locale="en-US" today="2026-11-07" autoAdvance={false}>
        <DateField.Input className="date-field-input" />
      </DateField.Root>
      <Field.Description className="muted">
        Focus stays on a part when it is full. Press Tab or the right arrow to move on.
      </Field.Description>
    </Field.Root>
  )
}
