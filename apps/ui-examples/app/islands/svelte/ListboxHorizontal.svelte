<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  const sizes = ['XS', 'S', 'M', 'L', 'XL']
</script>

<div class="field">
  <div id="listbox-size-label" class="listbox-label">Size</div>
  <Listbox.Root
    class="listbox listbox-horizontal"
    orientation="horizontal"
    defaultValue="M"
    aria-labelledby="listbox-size-label" {...play('Root')}
  >
    {#each sizes as size (size)}
      <Listbox.Item value={size} class="listbox-chip" {...play('Item')}>
        <Listbox.ItemText {...play('ItemText')}>{size}</Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <p class="muted">The left and right arrow keys move focus; right to left mirrors them.</p>
</div>
