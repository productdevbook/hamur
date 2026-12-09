<script lang="ts">
  import {
    SegmentGroup,
    SegmentGroupIndicator,
    SegmentGroupItem,
  } from '../../../svelte/segment-group'

  let {
    label,
    defaultValue,
    items,
  }: { label: string; defaultValue: string; items: { value: string; label: string }[] } = $props()
</script>

<SegmentGroup class="mt-7" aria-label={label} {defaultValue}>
  <SegmentGroupIndicator />
  {#each items as item (item.value)}
    <SegmentGroupItem value={item.value}>{item.label}</SegmentGroupItem>
  {/each}
</SegmentGroup>
