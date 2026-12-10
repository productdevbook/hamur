import { Listbox } from '@hamur/ui-react/listbox'
import { play } from '../play'

const plans = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]

export default function ListboxReadOnlyExample() {
  return (
    <div className="field">
      <div id="listbox-plan-label" className="listbox-label">
        Plan
      </div>
      <Listbox.Root
        className="listbox"
        readOnly
        defaultValue="pro"
        aria-labelledby="listbox-plan-label"
        {...play('Root')}
      >
        {plans.map((plan) => (
          <Listbox.Item
            key={plan.value}
            value={plan.value}
            className="listbox-item"
            {...play('Item')}
          >
            <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
              ✓
            </Listbox.ItemIndicator>
            <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
              {plan.label}
            </Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <p className="muted">Focus moves through the plans; the value stays Pro.</p>
    </div>
  )
}
