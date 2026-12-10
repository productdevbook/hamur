import { createSignal } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { play } from '../play'

export default function CheckboxExample() {
  const [accepted, setAccepted] = createSignal(false)
  return (
    <div class="stack">
      <label class="row">
        <Checkbox.Root
          class="checkbox"
          {...play('Root', { onCheckedChange: (checked: boolean) => setAccepted(checked) })}
        >
          <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
            ✓
          </Checkbox.Indicator>
        </Checkbox.Root>
        Accept the terms
      </label>
      <label class="row">
        <Checkbox.Root class="checkbox" defaultChecked {...play('Root')}>
          <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
            ✓
          </Checkbox.Indicator>
        </Checkbox.Root>
        Send me updates
      </label>
      <label class="row">
        <Checkbox.Root class="checkbox" disabled {...play('Root')}>
          <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
            ✓
          </Checkbox.Indicator>
        </Checkbox.Root>
        Disabled
      </label>
      <p class="muted">The terms are {accepted() ? 'accepted' : 'not accepted'}</p>
    </div>
  )
}
