import { Field } from '@hamur/ui-react/field'
import { YearField } from '@hamur/ui-react/year-field'
import { play } from './_play'

export default function YearFieldExample() {
  return (
    <Field.Root name="born" className="field">
      <Field.Label>Birth year</Field.Label>
      <YearField.Root
        className="date-field"
        locale="en-US"
        today="2026-11-07"
        max="2026"
        autoComplete="bday"
        {...play('Root')}
      >
        <YearField.Input className="date-field-input" {...play('Input')}>
          {({ segments }) =>
            segments.map((segment) => (
              <YearField.Segment
                key={segment.index}
                segment={segment}
                className="date-field-segment"
                {...play('Segment')}
              />
            ))
          }
        </YearField.Input>
        <YearField.Clear className="date-field-clear" {...play('Clear')}>
          ×
        </YearField.Clear>
      </YearField.Root>
    </Field.Root>
  )
}
