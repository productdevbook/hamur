import { For } from 'solid-js'
import { DurationField } from '@hamur/ui-solid/duration-field'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

export default function DurationFieldExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Session length</Field.Label>
      <DurationField.Root class="duration-box" defaultValue="PT1H30M" {...play('Root')}>
        <DurationField.Input class="duration-box-input" {...play('Input')}>
          {({ segments }) => (
            <For each={segments}>
              {(segment) => (
                <DurationField.Segment
                  segment={segment}
                  class="duration-box-segment"
                  {...play('Segment')}
                />
              )}
            </For>
          )}
        </DurationField.Input>
        <DurationField.Clear class="duration-box-clear" {...play('Clear')}>
          ×
        </DurationField.Clear>
      </DurationField.Root>
    </Field.Root>
  )
}
