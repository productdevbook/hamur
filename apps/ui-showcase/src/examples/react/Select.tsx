import { Select } from '@hamur/ui-react/select'
import { play } from '../play'

const apples = [
  { label: 'Gala', value: 'gala' },
  { label: 'Fuji', value: 'fuji' },
  { label: 'Honeycrisp', value: 'honeycrisp' },
  { label: 'Granny Smith', value: 'granny-smith' },
  { label: 'Pink Lady', value: 'pink-lady' },
]

export default function SelectExample() {
  return (
    <Select.Root items={apples} {...play('Root')}>
      <div className="field">
        <Select.Label className="select-label" {...play('Label')}>
          Apple
        </Select.Label>
        <Select.Trigger className="select" {...play('Trigger')}>
          <Select.Value className="select-value" placeholder="Select apple" {...play('Value')} />
          <Select.Icon className="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Select.Popup className="select-popup" {...play('Popup')}>
            <Select.ScrollUpArrow className="select-scroll-arrow" {...play('ScrollUpArrow')} />
            <Select.List className="select-list" {...play('List')}>
              {apples.map(({ label, value }) => (
                <Select.Item key={value} value={value} className="select-item" {...play('Item')}>
                  <Select.ItemIndicator
                    className="select-item-indicator"
                    {...play('ItemIndicator')}
                  >
                    ✓
                  </Select.ItemIndicator>
                  <Select.ItemText className="select-item-text" {...play('ItemText')}>
                    {label}
                  </Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
            <Select.ScrollDownArrow className="select-scroll-arrow" {...play('ScrollDownArrow')} />
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
