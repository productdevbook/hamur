import { For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from './_play'

const plans = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]

export default function ListboxReadOnlyExample() {
  return (
    <div class="field">
      <div id="listbox-plan-label" class="listbox-label">
        Plan
      </div>
      <Listbox.Root
        class="listbox"
        readOnly
        defaultValue="pro"
        aria-labelledby="listbox-plan-label"
        {...play('Root')}
      >
        <For each={plans}>
          {(plan) => (
            <Listbox.Item value={plan.value} class="listbox-item" {...play('Item')}>
              <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                {plan.label}
              </Listbox.ItemText>
            </Listbox.Item>
          )}
        </For>
      </Listbox.Root>
      <p class="muted">Focus moves through the plans; the value stays Pro.</p>
    </div>
  )
}
