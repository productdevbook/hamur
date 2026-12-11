<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  const shipping = [
    { value: 'standard', label: 'Standard' },
    { value: 'express', label: 'Express' },
    { value: 'overnight', label: 'Overnight' },
  ]
  const days = [
    { value: 'monday', label: 'Monday' },
    { value: 'tuesday', label: 'Tuesday' },
    { value: 'saturday', label: 'Saturday', disabled: true },
    { value: 'sunday', label: 'Sunday', disabled: true },
  ]
</script>

<div class="stack">
  <div class="field">
    <div id="listbox-shipping-label" class="listbox-label">Shipping (disabled)</div>
    <Listbox.Root
      class="listbox"
      disabled
      defaultValue="standard"
      aria-labelledby="listbox-shipping-label" {...play('Root')}
    >
      {#each shipping as item (item.value)}
        <Listbox.Item value={item.value} class="listbox-item" {...play('Item')}>
          <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
          <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{item.label}</Listbox.ItemText>
        </Listbox.Item>
      {/each}
    </Listbox.Root>
  </div>
  <div class="field">
    <div id="listbox-day-label" class="listbox-label">Delivery day</div>
    <Listbox.Root class="listbox" aria-labelledby="listbox-day-label" {...play('Root')}>
      {#each days as item (item.value)}
        <Listbox.Item value={item.value} disabled={item.disabled} class="listbox-item" {...play('Item')}>
          <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
          <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{item.label}</Listbox.ItemText>
        </Listbox.Item>
      {/each}
    </Listbox.Root>
  </div>
</div>
