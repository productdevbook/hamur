import { For } from 'solid-js'
import { TimeField } from '@hamur/ui-solid/time-field'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function TimeFieldExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Start time</Field.Label>
      <TimeField.Root
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        hourCycle={12}
        {...play('Root')}
      >
        <TimeField.Input class="date-field-input" {...play('Input')}>
          {({ segments }) => (
            <For each={segments}>
              {(segment) => (
                <TimeField.Segment
                  segment={segment}
                  class="date-field-segment"
                  {...play('Segment')}
                />
              )}
            </For>
          )}
        </TimeField.Input>
        <TimeField.Clear class="date-field-clear" {...play('Clear')}>
          ×
        </TimeField.Clear>
      </TimeField.Root>
    </Field.Root>
  )
}
