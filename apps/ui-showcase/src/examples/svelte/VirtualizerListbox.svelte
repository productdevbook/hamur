<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { Virtualizer } from '@hamur/ui-svelte/virtualizer'

  const words = ['Amber', 'Cedar', 'Fern', 'Jade', 'Moss', 'Pearl', 'Sage', 'Zinc']
  const options = Array.from(
    { length: 5000 },
    (_, index) =>
      `${words[Math.floor((index * words.length) / 5000)]} ${String(index + 1).padStart(4, '0')}`,
  )
  let value = $state<string | null>(null)
</script>

<div class="field">
  <div id="virtualizer-listbox-label" class="listbox-label">5,000 colors</div>
  <Listbox.Root
    class="listbox virtualizer-listbox"
    aria-labelledby="virtualizer-listbox-label"
    items={options}
    {value}
    onValueChange={(next: string | null) => (value = next)}
  >
    <Virtualizer class="virtualizer-listbox-scroller" style="height: 260px" itemHeight={32}>
      {#snippet children(option: string)}
        <Listbox.Item value={option} class="listbox-item">
          <Listbox.ItemIndicator class="listbox-item-indicator">✓</Listbox.ItemIndicator>
          <Listbox.ItemText class="listbox-item-text">{option}</Listbox.ItemText>
        </Listbox.Item>
      {/snippet}
    </Virtualizer>
  </Listbox.Root>
  <p class="muted">Selected: {value ?? 'none'}</p>
</div>
