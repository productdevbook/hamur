import { createSignal } from 'solid-js'
import { TimeField } from '@hamur/ui-solid/time-field'
import { Field } from '@hamur/ui-solid/field'

export default function TimeField24hSecondsExample() {
  const [value, setValue] = createSignal<string | null>(null)
  return (
    <Field.Root class="field">
      <Field.Label>Lap time</Field.Label>
      <TimeField.Root
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        hourCycle={24}
        granularity="second"
        onValueChange={(next) => setValue(next)}
      >
        <TimeField.Input class="date-field-input" />
      </TimeField.Root>
      <p class="muted">Value: {value() ?? 'none'}</p>
    </Field.Root>
  )
}
