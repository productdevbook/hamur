<script lang="ts">
  import { SegmentGroup } from '@hamur/ui-svelte/segment-group'

  const densities = [
    { value: 'compact', label: 'Compact' },
    { value: 'comfortable', label: 'Comfortable' },
    { value: 'spacious', label: 'Spacious' },
  ]
</script>

<SegmentGroup.Root
  class="segment-group"
  aria-label="Row density"
  orientation="vertical"
  defaultValue="comfortable"
>
  <SegmentGroup.Indicator class="segment-group-indicator" />
  {#each densities as density (density.value)}
    <SegmentGroup.Item class="segment-group-item" value={density.value}>
      {density.label}
    </SegmentGroup.Item>
  {/each}
</SegmentGroup.Root>
