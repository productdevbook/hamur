import { createSignal, For } from 'solid-js'
import { Composite } from '@hamur/ui-solid/composite'

const fruits = ['Apple', 'Apricot', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango']

export default function CompositeListboxExample() {
  const [selected, setSelected] = createSignal(fruits[0])
  return (
    <div class="stack">
      <Composite.Root
        class="composite-list"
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
        <For each={fruits}>
          {(fruit) => (
            <Composite.Item
              class="composite-option"
              role="option"
              aria-selected={selected() === fruit ? 'true' : 'false'}
              onClick={() => setSelected(fruit)}
            >
              {fruit}
            </Composite.Item>
          )}
        </For>
      </Composite.Root>
      <p class="muted">Selected: {selected()}</p>
    </div>
  )
}
