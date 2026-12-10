import { createSignal, For } from 'solid-js'
import { ColorSwatchPicker } from '@hamur/ui-solid/color-swatch-picker'
import { play } from './_play'

const tokens = [
  { name: 'Danger', value: '#e5484d' },
  { name: 'Warning', value: '#f76b15' },
  { name: 'Caution', value: '#ffc53d' },
  { name: 'Success', value: '#46a758' },
  { name: 'Info', value: '#0090ff' },
  { name: 'Brand', value: '#8e4ec6' },
]

export default function ColorSwatchPickerExample() {
  const [value, setValue] = createSignal<string | null>('#0090ff')
  const token = () => tokens.find((t) => t.value === value())
  return (
    <div class="field">
      <span id="color-token-label" class="color-swatch-picker-label">
        Accent token
      </span>
      <ColorSwatchPicker.Root
        class="color-swatch-picker"
        aria-labelledby="color-token-label"
        value={value()}
        {...play('Root', { onValueChange: (next: string | null) => setValue(next) })}
      >
        <For each={tokens}>
          {(t) => (
            <ColorSwatchPicker.Item
              value={t.value}
              aria-label={t.name}
              class="color-swatch-picker-item"
              {...play('Item')}
            />
          )}
        </For>
      </ColorSwatchPicker.Root>
      <p class="muted">Selected: {token() ? `${token()!.name} (${token()!.value})` : 'none'}</p>
    </div>
  )
}
