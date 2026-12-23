import { DurationField } from '@hamur/ui-solid/duration-field'
import { Field } from '@hamur/ui-solid/field'

export default function DurationFieldUnitsExample() {
  return (
    <div class="stack">
      <Field.Root class="field">
        <Field.Label>Rental period</Field.Label>
        <DurationField.Root
          class="duration-box"
          largestUnit="days"
          defaultValue="P2DT3H"
        >
          <DurationField.Input class="duration-box-input" />
        </DurationField.Root>
      </Field.Root>
      <Field.Root class="field">
        <Field.Label>Lap time</Field.Label>
        <DurationField.Root
          class="duration-box"
          largestUnit="minutes"
          granularity="millisecond"
          defaultValue="PT1M42.5S"
        >
          <DurationField.Input class="duration-box-input" />
        </DurationField.Root>
      </Field.Root>
      <Field.Root class="field">
        <Field.Label>Clip length (h:mm:ss)</Field.Label>
        <DurationField.Root
          class="duration-box"
          unitDisplay="none"
          granularity="second"
          defaultValue="PT1H4M30S"
        >
          <DurationField.Input class="duration-box-input" />
        </DurationField.Root>
      </Field.Root>
    </div>
  )
}
