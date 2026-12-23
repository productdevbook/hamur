import { DurationField } from '@hamur/ui-react/duration-field'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function DurationFieldExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Session length</Field.Label>
      <DurationField.Root className="duration-box" defaultValue="PT1H30M" {...play('Root')}>
        <DurationField.Input className="duration-box-input" {...play('Input')}>
          {({ segments }) =>
            segments.map((segment) => (
              <DurationField.Segment
                key={segment.index}
                segment={segment}
                className="duration-box-segment"
                {...play('Segment')}
              />
            ))
          }
        </DurationField.Input>
        <DurationField.Clear className="duration-box-clear" {...play('Clear')}>
          ×
        </DurationField.Clear>
      </DurationField.Root>
    </Field.Root>
  )
}
