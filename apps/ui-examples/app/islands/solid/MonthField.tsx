import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { MonthField } from '@hamur/ui-solid/month-field'
import { play } from './_play'

export default function MonthFieldExample() {
  return (
    <Field.Root name="expiry" class="field">
      <Field.Label>Expiry date</Field.Label>
      <MonthField.Root
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        autoComplete="cc-exp"
        {...play('Root')}
      >
        <MonthField.Input class="date-field-input" {...play('Input')}>
          {({ segments }) => (
            <For each={segments}>
              {(segment) => (
                <MonthField.Segment
                  segment={segment}
                  class="date-field-segment"
                  {...play('Segment')}
                />
              )}
            </For>
          )}
        </MonthField.Input>
        <MonthField.Clear class="date-field-clear" {...play('Clear')}>
          ×
        </MonthField.Clear>
      </MonthField.Root>
      <Field.Description class="muted">The month and year printed on the card.</Field.Description>
    </Field.Root>
  )
}
