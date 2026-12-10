import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { Virtualizer } from '@hamur/ui-react/virtualizer'

const words = ['Amber', 'Cedar', 'Fern', 'Jade', 'Moss', 'Pearl', 'Sage', 'Zinc']
const options = Array.from(
  { length: 5000 },
  (_, index) =>
    `${words[Math.floor((index * words.length) / 5000)]} ${String(index + 1).padStart(4, '0')}`,
)

export default function VirtualizerListboxExample() {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div className="field">
      <div id="virtualizer-listbox-label" className="listbox-label">
        5,000 colors
      </div>
      <Listbox.Root
        className="listbox virtualizer-listbox"
        aria-labelledby="virtualizer-listbox-label"
        items={options}
        value={value}
        onValueChange={(next) => setValue(next as string | null)}
      >
        <Virtualizer
          className="virtualizer-listbox-scroller"
          style={{ height: 260 }}
          itemHeight={32}
        >
          {(option: string) => (
            <Listbox.Item value={option} className="listbox-item">
              <Listbox.ItemIndicator className="listbox-item-indicator">✓</Listbox.ItemIndicator>
              <Listbox.ItemText className="listbox-item-text">{option}</Listbox.ItemText>
            </Listbox.Item>
          )}
        </Virtualizer>
      </Listbox.Root>
      <p className="muted">Selected: {value ?? 'none'}</p>
    </div>
  )
}
