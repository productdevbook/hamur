<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  const colors = [
    { value: 'red', label: 'Red' },
    { value: 'green', label: 'Green' },
    { value: 'blue', label: 'Blue' },
    { value: 'yellow', label: 'Yellow' },
  ]
  let highlighted = $state<string | null>(null)
</script>

<div class="field">
  <div id="listbox-color-label" class="listbox-label">Color</div>
  <Listbox.Root
    class="listbox"
    highlightedValue={highlighted}
    aria-labelledby="listbox-color-label" {...play('Root', { onHighlightChange: (next: string | null) => (highlighted = next) })}
  >
    {#each colors as color (color.value)}
      <Listbox.Item value={color.value} class="listbox-item" {...play('Item')}>
        <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
        <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{color.label}</Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <p class="muted">Highlighted: {highlighted ?? 'none'}</p>
</div>
