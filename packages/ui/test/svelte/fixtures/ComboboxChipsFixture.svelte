<script lang="ts">
  import {
    Combobox,
    ComboboxChip,
    ComboboxChips,
    ComboboxChipsInput,
    ComboboxValue,
  } from '../../../svelte/combobox'
</script>

<Combobox items={['Apple', 'Banana', 'Cherry']} multiple defaultValue={['Apple']}>
  <ComboboxChips>
    <ComboboxValue>
      {#snippet children(values: string[])}
        {#each values as value (value)}
          <ComboboxChip>{value}</ComboboxChip>
        {/each}
      {/snippet}
    </ComboboxValue>
    <ComboboxChipsInput />
  </ComboboxChips>
</Combobox>
