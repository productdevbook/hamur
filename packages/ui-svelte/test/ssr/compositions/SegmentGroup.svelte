<script lang="ts">
  import { SegmentGroup } from '../../../src/segment-group'
</script>

<h2 id="view">View</h2>
<SegmentGroup.Root aria-labelledby="view" name="view" defaultValue="week">
  <SegmentGroup.Indicator renderBeforeHydration />
  <SegmentGroup.Item value="day">Day</SegmentGroup.Item>
  <SegmentGroup.Item value="week">Week</SegmentGroup.Item>
  <SegmentGroup.Item value="month">Month</SegmentGroup.Item>
</SegmentGroup.Root>
