import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from '../play'

const channels = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'push', label: 'Push' },
]

export default function ListboxDisallowEmptyExample() {
  const [value, setValue] = React.useState<string[]>(['email'])
  return (
    <div className="field">
      <div id="listbox-notify-label" className="listbox-label">
        Notify me by
      </div>
      <Listbox.Root
        className="listbox"
        multiple
        disallowEmptySelection
        value={value}
        aria-labelledby="listbox-notify-label"
        {...play('Root', { onValueChange: setValue })}
      >
        {channels.map((channel) => (
          <Listbox.Item
            key={channel.value}
            value={channel.value}
            className="listbox-item"
            {...play('Item')}
          >
            <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
              ✓
            </Listbox.ItemIndicator>
            <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
              {channel.label}
            </Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <p className="muted">Selected: {value.join(', ')}</p>
    </div>
  )
}
