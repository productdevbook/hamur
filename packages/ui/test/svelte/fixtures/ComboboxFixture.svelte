<script lang="ts">
  import {
    Combobox,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
  } from '../../../svelte/combobox'

  const fruits = ['Apple', 'Banana', 'Cherry']

  let { open, showClear, value }: { open?: boolean; showClear?: boolean; value?: string } =
    $props()
</script>

<Combobox items={fruits} defaultOpen={open} defaultValue={value}>
  <ComboboxInput placeholder="Fruit" class="mt-7" {showClear} />
  <ComboboxContent>
    <ComboboxEmpty>No fruit found.</ComboboxEmpty>
    <ComboboxList>
      <ComboboxCollection>
        {#snippet children(item: string)}
          <ComboboxItem value={item}>{item}</ComboboxItem>
        {/snippet}
      </ComboboxCollection>
    </ComboboxList>
  </ComboboxContent>
</Combobox>
