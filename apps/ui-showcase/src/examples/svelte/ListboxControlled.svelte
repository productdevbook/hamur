<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from '../play'

  const fruits = [
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana' },
    { value: 'mango', label: 'Mango' },
  ]
  let value = $state('banana')
  let reason = $state('none')
  function onValueChange(next: string, details: { reason: string }) {
    value = next
    reason = details.reason
  }
</script>

<div class="field">
  <div id="listbox-controlled-label" class="listbox-label">Fruit</div>
  <Listbox.Root
    class="listbox"
    {value}
    aria-labelledby="listbox-controlled-label" {...play('Root', { onValueChange })}
  >
    {#each fruits as fruit (fruit.value)}
      <Listbox.Item value={fruit.value} class="listbox-item" {...play('Item')}>
        <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
        <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{fruit.label}</Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <button class="button" type="button" onclick={() => (value = 'mango')}>Pick Mango</button>
  <p class="muted">Value: {value}. Last reason: {reason}</p>
</div>
