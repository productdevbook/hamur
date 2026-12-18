import { createSignal } from 'solid-js'
import { DateTimeField } from '@hamur/ui-solid/date-time-field'
import { Field } from '@hamur/ui-solid/field'

export default function DateTimeField24hSecondsExample() {
  const [value, setValue] = createSignal<string | null>(null)
  return (
    <Field.Root class="field">
      <Field.Label>Departure</Field.Label>
      <DateTimeField.Root
        class="date-field"
        locale="en-GB"
        today="2026-11-07"
        hourCycle={24}
        granularity="second"
        onValueChange={(next) => setValue(next)}
      >
        <DateTimeField.Input class="date-field-input" />
        <DateTimeField.Clear class="date-field-clear">×</DateTimeField.Clear>
      </DateTimeField.Root>
      <p class="muted">Value: {value() ?? 'none'}</p>
    </Field.Root>
  )
}
