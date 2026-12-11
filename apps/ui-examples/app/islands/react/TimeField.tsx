import { TimeField } from '@hamur/ui-react/time-field'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function TimeFieldExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Start time</Field.Label>
      <TimeField.Root
        className="date-field"
        locale="en-US"
        today="2026-11-07"
        hourCycle={12}
        {...play('Root')}
      >
        <TimeField.Input className="date-field-input" {...play('Input')}>
          {({ segments }) =>
            segments.map((segment) => (
              <TimeField.Segment
                key={segment.index}
                segment={segment}
                className="date-field-segment"
                {...play('Segment')}
              />
            ))
          }
        </TimeField.Input>
        <TimeField.Clear className="date-field-clear" {...play('Clear')}>
          ×
        </TimeField.Clear>
      </TimeField.Root>
    </Field.Root>
  )
}
