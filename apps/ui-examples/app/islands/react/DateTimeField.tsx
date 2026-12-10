import * as React from 'react'
import { DateTimeField } from '@hamur/ui-react/date-time-field'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function DateTimeFieldExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <Field.Root className="field">
      <Field.Label>Meeting</Field.Label>
      <DateTimeField.Root
        className="date-field"
        locale="en-US"
        today="2026-11-07"
        {...play('Root', { onValueChange: (next: string | null) => setValue(next) })}
      >
        <DateTimeField.Input className="date-field-input" {...play('Input')}>
          {({ segments }) =>
            segments.map((segment) => (
              <DateTimeField.Segment
                key={segment.index}
                segment={segment}
                className="date-field-segment"
                {...play('Segment')}
              />
            ))
          }
        </DateTimeField.Input>
        <DateTimeField.Clear className="date-field-clear" {...play('Clear')}>
          ×
        </DateTimeField.Clear>
      </DateTimeField.Root>
      <p className="muted">Value: {value ?? 'none'}</p>
    </Field.Root>
  )
}
