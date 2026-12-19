import { Field } from '@hamur/ui-react/field'
import { YearField } from '@hamur/ui-react/year-field'

export default function YearFieldLimitsExample() {
  return (
    <Field.Root className="field" validationMode="onChange">
      <Field.Label>Founding year</Field.Label>
      <YearField.Root
        className="date-field"
        locale="en-US"
        today="2026-11-07"
        min="1990"
        max="2026"
      >
        <YearField.Input className="date-field-input" />
        <YearField.Clear className="date-field-clear">×</YearField.Clear>
      </YearField.Root>
      <Field.Description className="muted">From 1990 to 2026.</Field.Description>
      <Field.Error className="error" />
    </Field.Root>
  )
}
