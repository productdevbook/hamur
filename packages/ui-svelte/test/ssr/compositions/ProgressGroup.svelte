<script lang="ts">
  import { ProgressGroup } from '../../../src/progress-group'

  const names = ['Uploaded', 'Processed']
</script>

<ProgressGroup.Root value={[30, 20]}>
  <ProgressGroup.Label>Import</ProgressGroup.Label>
  <ProgressGroup.Value />
  <ProgressGroup.Track>
    {#each names as _, index (index)}
      <ProgressGroup.Indicator {index} />
    {/each}
  </ProgressGroup.Track>
  {#each names as name, index (index)}
    <ProgressGroup.Item {index}>
      <ProgressGroup.ItemLabel>{name}</ProgressGroup.ItemLabel>
      <ProgressGroup.ItemValue />
    </ProgressGroup.Item>
  {/each}
</ProgressGroup.Root>
<ProgressGroup.Root value={null}>
  <ProgressGroup.Label>Waiting</ProgressGroup.Label>
  <ProgressGroup.Value />
  <ProgressGroup.Track>
    <ProgressGroup.Indicator index={0} />
  </ProgressGroup.Track>
  <ProgressGroup.Item index={0}>
    <ProgressGroup.ItemLabel>Queued</ProgressGroup.ItemLabel>
  </ProgressGroup.Item>
</ProgressGroup.Root>
