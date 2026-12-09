import * as React from 'react'
import { TimeField } from '@hamur/ui-react/time-field'
import { Field } from '@hamur/ui-react/field'

export default function TimeField24hSecondsExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <Field.Root className="field">
      <Field.Label>Lap time</Field.Label>
      <TimeField.Root
        className="date-field"
        locale="en-US"
        today="2026-11-07"
        hourCycle={24}
        granularity="second"
        onValueChange={(next) => setValue(next)}
      >
        <TimeField.Input className="date-field-input" />
      </TimeField.Root>
      <p className="muted">Value: {value ?? 'none'}</p>
    </Field.Root>
  )
}
