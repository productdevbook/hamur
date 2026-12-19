import * as React from 'react'
import { DateTimeField } from '@hamur/ui-react/date-time-field'
import { Field } from '@hamur/ui-react/field'

export default function DateTimeField24hSecondsExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <Field.Root className="field">
      <Field.Label>Departure</Field.Label>
      <DateTimeField.Root
        className="date-field"
        locale="en-GB"
        today="2026-11-07"
        hourCycle={24}
        granularity="second"
        onValueChange={(next) => setValue(next)}
      >
        <DateTimeField.Input className="date-field-input" />
        <DateTimeField.Clear className="date-field-clear">×</DateTimeField.Clear>
      </DateTimeField.Root>
      <p className="muted">Value: {value ?? 'none'}</p>
    </Field.Root>
  )
}
