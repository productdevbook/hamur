<script lang="ts">
  import {
    Listbox,
    ListboxEmpty,
    ListboxGroup,
    ListboxGroupLabel,
    ListboxItem,
    ListboxItemIndicator,
    ListboxItemText,
    ListboxSeparator,
  } from '../../../svelte/listbox'

  let {
    multiple = false,
    empty = false,
    class: className,
  }: { multiple?: boolean; empty?: boolean; class?: string } = $props()
</script>

<Listbox aria-label="Fruit" class={className} {multiple} defaultValue={multiple ? ['apple'] : 'apple'}>
  {#if empty}
    <ListboxEmpty>No fruit</ListboxEmpty>
  {:else}
    <ListboxGroup>
      <ListboxGroupLabel>Fruit</ListboxGroupLabel>
      <ListboxItem value="apple">
        <ListboxItemText>Apple</ListboxItemText>
        <ListboxItemIndicator keepMounted />
      </ListboxItem>
      <ListboxItem value="banana">
        <ListboxItemText>Banana</ListboxItemText>
        <ListboxItemIndicator keepMounted />
      </ListboxItem>
    </ListboxGroup>
    <ListboxSeparator />
    <ListboxGroup>
      <ListboxGroupLabel>Vegetables</ListboxGroupLabel>
      <ListboxItem value="carrot">
        <ListboxItemText>Carrot</ListboxItemText>
      </ListboxItem>
    </ListboxGroup>
  {/if}
</Listbox>
