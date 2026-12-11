<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  const results = [
    { value: 'report', label: 'Report.pdf' },
    { value: 'budget', label: 'Budget.xlsx' },
    { value: 'notes', label: 'Notes.txt' },
  ]
  let shown = $state(false)
</script>

<div class="field">
  <div id="listbox-results-label" class="listbox-label">Results</div>
  <Listbox.Root class="listbox" aria-labelledby="listbox-results-label" {...play('Root')}>
    <Listbox.Empty class="listbox-empty" {...play('Empty')}>No results</Listbox.Empty>
    {#if shown}
      {#each results as result (result.value)}
        <Listbox.Item value={result.value} class="listbox-item" {...play('Item')}>
          <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
          <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{result.label}</Listbox.ItemText>
        </Listbox.Item>
      {/each}
    {/if}
  </Listbox.Root>
  <button class="button" type="button" onclick={() => (shown = !shown)}>
    {shown ? 'Remove items' : 'Add items'}
  </button>
</div>
