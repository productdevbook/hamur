import { createSignal, For } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { Radio } from '@hamur/ui-solid/radio'
import { RadioGroup } from '@hamur/ui-solid/radio-group'
import { play } from './_play'

const plans = ['free', 'pro', 'team']

export default function RadioGroupExample() {
  const [plan, setPlan] = createSignal('pro')
  const [locked, setLocked] = createSignal(false)
  return (
    <div class="stack">
      <RadioGroup
        class="stack"
        name="plan"
        value={plan()}
        readOnly={locked()}
        {...play('RadioGroup', { onValueChange: (value: string) => setPlan(value) })}
      >
        <For each={plans}>
          {(name) => (
            <label class="row">
              <Radio.Root class="radio" value={name}>
                <Radio.Indicator class="radio-indicator" />
              </Radio.Root>
              {name}
            </label>
          )}
        </For>
      </RadioGroup>
      <label class="row">
        <Checkbox.Root class="checkbox" onCheckedChange={(checked) => setLocked(checked)}>
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        Lock the choice
      </label>
      <p class="muted">Plan: {plan()}</p>
    </div>
  )
}
