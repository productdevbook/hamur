import { DateField } from '@hamur/ui-react/date-field'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function DateFieldExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Due date</Field.Label>
      <DateField.Root className="date-field" locale="en-US" today="2026-11-07" {...play('Root')}>
        <DateField.Input className="date-field-input" {...play('Input')}>
          {({ segments }) =>
            segments.map((segment) => (
              <DateField.Segment
                key={segment.index}
                segment={segment}
                className="date-field-segment"
                {...play('Segment')}
              />
            ))
          }
        </DateField.Input>
        <DateField.Clear className="date-field-clear" {...play('Clear')}>
          ×
        </DateField.Clear>
      </DateField.Root>
    </Field.Root>
  )
}
