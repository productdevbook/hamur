<script lang="ts">
  import { SegmentGroup } from '@hamur/ui-svelte/segment-group'
  import { play } from '../play'

  const views = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ]
</script>

<div>
  <h3 id="segment-group-view" class="segment-group-heading">View</h3>
  <SegmentGroup.Root
    class="segment-group"
    aria-labelledby="segment-group-view"
    defaultValue="week"
    {...play('Root')}
  >
    <SegmentGroup.Indicator class="segment-group-indicator" {...play('Indicator')} />
    {#each views as view (view.value)}
      <SegmentGroup.Item class="segment-group-item" value={view.value} {...play('Item')}>
        {view.label}
      </SegmentGroup.Item>
    {/each}
  </SegmentGroup.Root>
</div>
