import { createSignal, For } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { CheckboxGroup } from '@hamur/ui-solid/checkbox-group'
import { play } from './_play'

const fruits = ['apple', 'banana', 'cherry']

export default function CheckboxGroupExample() {
  const [value, setValue] = createSignal<string[]>(['banana'])
  return (
    <div class="stack">
      <CheckboxGroup
        class="stack"
        allValues={fruits}
        value={value()}
        {...play('CheckboxGroup', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <label class="row">
          <Checkbox.Root class="checkbox" parent>
            <Checkbox.Indicator class="checkbox-indicator"><span class="checkbox-check">✓</span><span class="checkbox-dash">–</span></Checkbox.Indicator>
          </Checkbox.Root>
          All fruit
        </label>
        <For each={fruits}>
          {(fruit) => (
            <label class="row nested">
              <Checkbox.Root class="checkbox" value={fruit}>
                <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
              </Checkbox.Root>
              {fruit}
            </label>
          )}
        </For>
      </CheckboxGroup>
      <p class="muted">Selected: {value().join(', ') || 'none'}</p>
    </div>
  )
}
