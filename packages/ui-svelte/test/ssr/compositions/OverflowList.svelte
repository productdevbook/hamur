<script lang="ts">
  import { OverflowList } from '../../../src/overflow-list'

  const items = ['A', 'B', 'C', 'D']
</script>

<OverflowList.Root maxVisibleItems={2}>
  {#each items as item (item)}
    <OverflowList.Item value={item}>{item}</OverflowList.Item>
  {/each}
  <OverflowList.Indicator>
    {#snippet children(state)}
      <button type="button" aria-label={state.label}>+{state.hiddenCount}</button>
    {/snippet}
  </OverflowList.Indicator>
  <ul>
    <OverflowList.HiddenItems>
      {#snippet children(entry)}
        <li>{entry.value}</li>
      {/snippet}
    </OverflowList.HiddenItems>
  </ul>
</OverflowList.Root>
