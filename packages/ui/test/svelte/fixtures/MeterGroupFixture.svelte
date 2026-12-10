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
  } from '../../../svelte/meter-group'
  import { groupLabels, groupValue } from '../../range-group-fixture.ts'

  // `itemClass`: the class of every ItemLabel and ItemValue.
  let { itemClass }: { itemClass?: string } = $props()
</script>

<MeterGroup value={groupValue}>
  <MeterGroupLabel>Storage</MeterGroupLabel>
  <MeterGroupValue />
  <MeterGroupTrack>
    {#each groupValue as _, index (index)}
      <MeterGroupIndicator {index} />
    {/each}
  </MeterGroupTrack>
  {#each groupLabels as label, index (label)}
    <MeterGroupItem {index}>
      <MeterGroupItemLabel class={itemClass}>{label}</MeterGroupItemLabel>
      <MeterGroupItemValue class={itemClass} />
    </MeterGroupItem>
  {/each}
</MeterGroup>
