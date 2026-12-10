import { createSignal, For } from 'solid-js'
import { DateTimeField } from '@hamur/ui-solid/date-time-field'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

export default function DateTimeFieldExample() {
  const [value, setValue] = createSignal<string | null>(null)
  return (
    <Field.Root class="field">
      <Field.Label>Meeting</Field.Label>
      <DateTimeField.Root
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        {...play('Root', { onValueChange: (next: string | null) => setValue(next) })}
      >
        <DateTimeField.Input class="date-field-input" {...play('Input')}>
          {({ segments }) => (
            <For each={segments}>
              {(segment) => (
                <DateTimeField.Segment
                  segment={segment}
                  class="date-field-segment"
                  {...play('Segment')}
                />
              )}
            </For>
          )}
        </DateTimeField.Input>
        <DateTimeField.Clear class="date-field-clear" {...play('Clear')}>
          ×
        </DateTimeField.Clear>
      </DateTimeField.Root>
      <p class="muted">Value: {value() ?? 'none'}</p>
    </Field.Root>
  )
}
