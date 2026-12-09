import { For } from 'solid-js'
import { DateField } from '@hamur/ui-solid/date-field'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function DateFieldExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Due date</Field.Label>
      <DateField.Root class="date-field" locale="en-US" today="2026-11-07" {...play('Root')}>
        <DateField.Input class="date-field-input" {...play('Input')}>
          {({ segments }) => (
            <For each={segments}>
              {(segment) => (
                <DateField.Segment
                  segment={segment}
                  class="date-field-segment"
                  {...play('Segment')}
                />
              )}
            </For>
          )}
        </DateField.Input>
        <DateField.Clear class="date-field-clear" {...play('Clear')}>
          ×
        </DateField.Clear>
      </DateField.Root>
    </Field.Root>
  )
}
