<script lang="ts">
  import { MeterGroup } from '../../../src/meter-group'

  const names = ['Apps', 'Photos', 'System']
</script>

<MeterGroup.Root value={[20, 40, 10]}>
  <MeterGroup.Label>Storage</MeterGroup.Label>
  <MeterGroup.Value />
  <MeterGroup.Track>
    {#each names as _, index (index)}
      <MeterGroup.Indicator {index} />
    {/each}
  </MeterGroup.Track>
  {#each names as name, index (index)}
    <MeterGroup.Item {index}>
      <MeterGroup.ItemLabel>{name}</MeterGroup.ItemLabel>
      <MeterGroup.ItemValue />
    </MeterGroup.Item>
  {/each}
</MeterGroup.Root>
