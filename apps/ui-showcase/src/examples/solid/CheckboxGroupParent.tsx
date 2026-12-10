import { createSignal, For } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { CheckboxGroup } from '@hamur/ui-solid/checkbox-group'
import { play } from '../play'

const apples = [
  { value: 'fuji-apple', label: 'Fuji' },
  { value: 'gala-apple', label: 'Gala' },
  { value: 'granny-smith-apple', label: 'Granny Smith' },
]

export default function CheckboxGroupParentExample() {
  const [value, setValue] = createSignal<string[]>([])
  return (
    <CheckboxGroup
      aria-labelledby="apples-caption"
      class="checkbox-tree"
      allValues={apples.map((apple) => apple.value)}
      value={value()}
      {...play('CheckboxGroup', { onValueChange: (next: string[]) => setValue(next) })}
    >
      <label class="row" id="apples-caption">
        <Checkbox.Root class="checkbox" parent>
          <Checkbox.Indicator class="checkbox-indicator">
            <span class="checkbox-check">✓</span>
            <span class="checkbox-dash">–</span>
          </Checkbox.Indicator>
        </Checkbox.Root>
        Apples
      </label>
      <For each={apples}>
        {(apple) => (
          <label class="row nested">
            <Checkbox.Root class="checkbox" value={apple.value}>
              <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
            </Checkbox.Root>
            {apple.label}
          </label>
        )}
      </For>
    </CheckboxGroup>
  )
}
