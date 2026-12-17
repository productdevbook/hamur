<script lang="ts">
  import {
    OverflowList,
    OverflowListHiddenItems,
    OverflowListIndicator,
    OverflowListItem,
  } from '../../../svelte/overflow-list'

  let { items, maxVisibleItems }: { items: string[]; maxVisibleItems: number } = $props()
</script>

<OverflowList {maxVisibleItems}>
  {#each items as item (item)}
    <OverflowListItem value={item}>{item}</OverflowListItem>
  {/each}
  <OverflowListIndicator>
    {#snippet children(state)}
      {state.hiddenCount} more
      <OverflowListHiddenItems>
        {#snippet children(entry)}
          <span data-hidden-entry>{entry.value}</span>
        {/snippet}
      </OverflowListHiddenItems>
    {/snippet}
  </OverflowListIndicator>
</OverflowList>
