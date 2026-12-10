<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from '../play'

  const toppings = [
    { value: 'cheese', label: 'Cheese' },
    { value: 'mushrooms', label: 'Mushrooms' },
    { value: 'olives', label: 'Olives' },
    { value: 'onions', label: 'Onions' },
    { value: 'peppers', label: 'Peppers' },
    { value: 'tomatoes', label: 'Tomatoes' },
  ]
  let value = $state<string[]>(['cheese', 'olives'])
</script>

<div class="field">
  <div id="listbox-toppings-label" class="listbox-label">Toppings</div>
  <Listbox.Root
    class="listbox"
    multiple
    {value}
    aria-labelledby="listbox-toppings-label" {...play('Root', { onValueChange: (next: string[]) => (value = next) })}
  >
    {#each toppings as topping (topping.value)}
      <Listbox.Item value={topping.value} class="listbox-item" {...play('Item')}>
        <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
        <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{topping.label}</Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <p class="muted">Selected: {value.join(', ') || 'none'}</p>
</div>
