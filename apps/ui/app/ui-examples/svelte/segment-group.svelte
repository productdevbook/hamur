<script lang="ts">
  import {
    SegmentGroup,
    SegmentGroupIndicator,
    SegmentGroupItem,
  } from '#lib/components/ui/segment-group/index.js'

  const views = ['Day', 'Week', 'Month']
</script>

<SegmentGroup aria-label="View" defaultValue="week">
  <SegmentGroupIndicator />
  {#each views as view (view)}
    <SegmentGroupItem value={view.toLowerCase()}>{view}</SegmentGroupItem>
  {/each}
</SegmentGroup>
