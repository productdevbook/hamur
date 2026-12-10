<script lang="ts">
  import {
    Listbox,
    ListboxGroup,
    ListboxGroupLabel,
    ListboxItem,
    ListboxItemIndicator,
    ListboxItemText,
    ListboxSeparator,
  } from '@hamur/ui/svelte/listbox'

  interface Option {
    value: string
    label: string
    disabled?: boolean
  }

  const fruits: Option[] = [
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana' },
    { value: 'blueberry', label: 'Blueberry', disabled: true },
  ]

  const vegetables: Option[] = [
    { value: 'carrot', label: 'Carrot' },
    { value: 'spinach', label: 'Spinach' },
  ]
</script>

<!-- shadcn has no Listbox; its box is the Input's and its rows are the Select's items. -->
<Listbox aria-label="Produce" defaultValue="banana" class="w-64">
  <ListboxGroup>
    <ListboxGroupLabel>Fruits</ListboxGroupLabel>
    {#each fruits as fruit (fruit.value)}
      <ListboxItem value={fruit.value} disabled={fruit.disabled}>
        <ListboxItemText>{fruit.label}</ListboxItemText>
        <ListboxItemIndicator />
      </ListboxItem>
    {/each}
  </ListboxGroup>
  <ListboxSeparator />
  <ListboxGroup>
    <ListboxGroupLabel>Vegetables</ListboxGroupLabel>
    {#each vegetables as vegetable (vegetable.value)}
      <ListboxItem value={vegetable.value}>
        <ListboxItemText>{vegetable.label}</ListboxItemText>
        <ListboxItemIndicator />
      </ListboxItem>
    {/each}
  </ListboxGroup>
</Listbox>
