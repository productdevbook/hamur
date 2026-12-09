import { Field } from '@hamur/ui-react/field'
import { MonthField } from '@hamur/ui-react/month-field'
import { play } from '../play'

export default function MonthFieldExample() {
  return (
    <Field.Root name="expiry" className="field">
      <Field.Label>Expiry date</Field.Label>
      <MonthField.Root
        className="date-field"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        autoComplete="cc-exp"
        {...play('Root')}
      >
        <MonthField.Input className="date-field-input" {...play('Input')}>
          {({ segments }) =>
            segments.map((segment) => (
              <MonthField.Segment
                key={segment.index}
                segment={segment}
                className="date-field-segment"
                {...play('Segment')}
              />
            ))
          }
        </MonthField.Input>
        <MonthField.Clear className="date-field-clear" {...play('Clear')}>
          ×
        </MonthField.Clear>
      </MonthField.Root>
      <Field.Description className="muted">
        The month and year printed on the card.
      </Field.Description>
    </Field.Root>
  )
}
