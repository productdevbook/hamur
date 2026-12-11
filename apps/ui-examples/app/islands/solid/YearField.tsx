import { For } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { YearField } from '@hamur/ui-solid/year-field'
import { play } from './_play'

export default function YearFieldExample() {
  return (
    <Field.Root name="born" class="field">
      <Field.Label>Birth year</Field.Label>
      <YearField.Root
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        max="2026"
        autoComplete="bday"
        {...play('Root')}
      >
        <YearField.Input class="date-field-input" {...play('Input')}>
          {({ segments }) => (
            <For each={segments}>
              {(segment) => (
                <YearField.Segment
                  segment={segment}
                  class="date-field-segment"
                  {...play('Segment')}
                />
              )}
            </For>
          )}
        </YearField.Input>
        <YearField.Clear class="date-field-clear" {...play('Clear')}>
          ×
        </YearField.Clear>
      </YearField.Root>
    </Field.Root>
  )
}
