import { createSignal, For, Show } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from './_play'

const results = [
  { value: 'report', label: 'Report.pdf' },
  { value: 'budget', label: 'Budget.xlsx' },
  { value: 'notes', label: 'Notes.txt' },
]

export default function ListboxEmptyExample() {
  const [shown, setShown] = createSignal(false)
  return (
    <div class="field">
      <div id="listbox-results-label" class="listbox-label">
        Results
      </div>
      <Listbox.Root class="listbox" aria-labelledby="listbox-results-label" {...play('Root')}>
        <Listbox.Empty class="listbox-empty" {...play('Empty')}>
          No results
        </Listbox.Empty>
        <Show when={shown()}>
          <For each={results}>
            {(result) => (
              <Listbox.Item value={result.value} class="listbox-item" {...play('Item')}>
                <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                  {result.label}
                </Listbox.ItemText>
              </Listbox.Item>
            )}
          </For>
        </Show>
      </Listbox.Root>
      <button class="button" type="button" onClick={() => setShown(!shown())}>
        {shown() ? 'Remove items' : 'Add items'}
      </button>
    </div>
  )
}
