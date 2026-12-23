import { DurationField } from '@hamur/ui-react/duration-field'
import { Field } from '@hamur/ui-react/field'

export default function DurationFieldUnitsExample() {
  return (
    <div className="stack">
      <Field.Root className="field">
        <Field.Label>Rental period</Field.Label>
        <DurationField.Root
          className="duration-box"
          largestUnit="days"
          defaultValue="P2DT3H"
        >
          <DurationField.Input className="duration-box-input" />
        </DurationField.Root>
      </Field.Root>
      <Field.Root className="field">
        <Field.Label>Lap time</Field.Label>
        <DurationField.Root
          className="duration-box"
          largestUnit="minutes"
          granularity="millisecond"
          defaultValue="PT1M42.5S"
        >
          <DurationField.Input className="duration-box-input" />
        </DurationField.Root>
      </Field.Root>
      <Field.Root className="field">
        <Field.Label>Clip length (h:mm:ss)</Field.Label>
        <DurationField.Root
          className="duration-box"
          unitDisplay="none"
          granularity="second"
          defaultValue="PT1H4M30S"
        >
          <DurationField.Input className="duration-box-input" />
        </DurationField.Root>
      </Field.Root>
    </div>
  )
}
