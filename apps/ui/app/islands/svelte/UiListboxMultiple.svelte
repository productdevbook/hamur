<script lang="ts">
  import {
    Listbox,
    ListboxItem,
    ListboxItemIndicator,
    ListboxItemText,
  } from '@hamur/ui/svelte/listbox'

  const toppings = [
    { value: 'cheese', label: 'Cheese' },
    { value: 'mushrooms', label: 'Mushrooms' },
    { value: 'olives', label: 'Olives' },
    { value: 'onions', label: 'Onions' },
  ]
</script>

<!-- shadcn has no Listbox; its box is the Input's and its rows are the Select's items. -->
<Listbox aria-label="Toppings" multiple defaultValue={['cheese', 'olives']} class="w-64">
  {#each toppings as topping (topping.value)}
    <ListboxItem value={topping.value}>
      <ListboxItemText>{topping.label}</ListboxItemText>
      <ListboxItemIndicator keepMounted />
    </ListboxItem>
  {/each}
</Listbox>
