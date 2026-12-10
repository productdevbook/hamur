import * as React from 'react'
import { Composite } from '@hamur/ui-react/composite'

const fruits = ['Apple', 'Apricot', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango']

export default function CompositeListboxExample() {
  const [selected, setSelected] = React.useState(fruits[0])
  return (
    <div className="stack">
      <Composite.Root
        className="composite-list"
        role="listbox"
        aria-label="Fruit"
        orientation="vertical"
        loopFocus
        typeahead
        enableHomeAndEndKeys
        onHighlightedIndexChange={(index, eventDetails) => {
          if (eventDetails.reason === 'keyboard') setSelected(fruits[index])
        }}
      >
        {fruits.map((fruit) => (
          <Composite.Item
            key={fruit}
            className="composite-option"
            role="option"
            aria-selected={selected === fruit}
            onClick={() => setSelected(fruit)}
          >
            {fruit}
          </Composite.Item>
        ))}
      </Composite.Root>
      <p className="muted">Selected: {selected}</p>
    </div>
  )
}
