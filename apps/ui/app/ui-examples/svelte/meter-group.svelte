<script lang="ts">
  import {
    MeterGroup,
    MeterGroupIndicator,
    MeterGroupItem,
    MeterGroupItemLabel,
    MeterGroupItemValue,
    MeterGroupLabel,
    MeterGroupTrack,
    MeterGroupValue,
  } from '#lib/components/ui/meter-group/index.js'

  const kinds = ['Apps', 'Photos', 'System']
</script>

<MeterGroup value={[20, 35, 12]} class="w-72">
  <MeterGroupLabel>Storage Used</MeterGroupLabel>
  <MeterGroupValue />
  <MeterGroupTrack>
    {#each kinds as name, index (name)}
      <MeterGroupIndicator {index} />
    {/each}
  </MeterGroupTrack>
  {#each kinds as name, index (name)}
    <MeterGroupItem {index}>
      <MeterGroupItemLabel>{name}</MeterGroupItemLabel>
      <MeterGroupItemValue />
    </MeterGroupItem>
  {/each}
</MeterGroup>
