import { createSignal, For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from '../play'

const colors = [
  { value: 'red', label: 'Red' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
  { value: 'yellow', label: 'Yellow' },
]

export default function ListboxHighlightExample() {
  const [highlighted, setHighlighted] = createSignal<string | null>(null)
  return (
    <div class="field">
      <div id="listbox-color-label" class="listbox-label">
        Color
      </div>
      <Listbox.Root
        class="listbox"
        highlightedValue={highlighted()}
        aria-labelledby="listbox-color-label"
        {...play('Root', { onHighlightChange: (next: string | null) => setHighlighted(next) })}
      >
        <For each={colors}>
          {(color) => (
            <Listbox.Item value={color.value} class="listbox-item" {...play('Item')}>
              <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                {color.label}
              </Listbox.ItemText>
            </Listbox.Item>
          )}
        </For>
      </Listbox.Root>
      <p class="muted">Highlighted: {highlighted() ?? 'none'}</p>
    </div>
  )
}
