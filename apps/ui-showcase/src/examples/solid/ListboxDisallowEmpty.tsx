import { createSignal, For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from '../play'

const channels = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'push', label: 'Push' },
]

export default function ListboxDisallowEmptyExample() {
  const [value, setValue] = createSignal<string[]>(['email'])
  return (
    <div class="field">
      <div id="listbox-notify-label" class="listbox-label">
        Notify me by
      </div>
      <Listbox.Root
        class="listbox"
        multiple
        disallowEmptySelection
        value={value()}
        aria-labelledby="listbox-notify-label"
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <For each={channels}>
          {(channel) => (
            <Listbox.Item value={channel.value} class="listbox-item" {...play('Item')}>
              <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                {channel.label}
              </Listbox.ItemText>
            </Listbox.Item>
          )}
        </For>
      </Listbox.Root>
      <p class="muted">Selected: {value().join(', ')}</p>
    </div>
  )
}
