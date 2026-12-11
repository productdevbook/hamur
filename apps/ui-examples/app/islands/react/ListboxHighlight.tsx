import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

const colors = [
  { value: 'red', label: 'Red' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
  { value: 'yellow', label: 'Yellow' },
]

export default function ListboxHighlightExample() {
  const [highlighted, setHighlighted] = React.useState<string | null>(null)
  return (
    <div className="field">
      <div id="listbox-color-label" className="listbox-label">
        Color
      </div>
      <Listbox.Root
        className="listbox"
        highlightedValue={highlighted}
        aria-labelledby="listbox-color-label"
        {...play('Root', { onHighlightChange: setHighlighted })}
      >
        {colors.map((color) => (
          <Listbox.Item
            key={color.value}
            value={color.value}
            className="listbox-item"
            {...play('Item')}
          >
            <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
              ✓
            </Listbox.ItemIndicator>
            <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
              {color.label}
            </Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <p className="muted">Highlighted: {highlighted ?? 'none'}</p>
    </div>
  )
}
