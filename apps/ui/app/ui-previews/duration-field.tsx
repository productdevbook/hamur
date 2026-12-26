import {
  DurationField,
  DurationFieldClear,
  DurationFieldInput,
} from '@hamur/ui/react/duration-field'
import { Field, FieldLabel } from '@hamur/ui/react/field'

export default function DurationFieldDemo() {
  return (
    <Field>
      <FieldLabel>Travel time</FieldLabel>
      <DurationField defaultValue="PT1H30M" granularity="minute">
        <DurationFieldInput />
        <DurationFieldClear />
      </DurationField>
    </Field>
  )
}
