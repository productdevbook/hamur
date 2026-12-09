<script lang="ts">
  import {
    ProgressGroup,
    ProgressGroupIndicator,
    ProgressGroupItem,
    ProgressGroupItemLabel,
    ProgressGroupItemValue,
    ProgressGroupLabel,
    ProgressGroupTrack,
    ProgressGroupValue,
  } from '../../../svelte/progress-group'
  import { groupLabels, groupValue } from '../../range-group-fixture.ts'

  // `itemClass`: the class of every ItemLabel and ItemValue.
  let { itemClass }: { itemClass?: string } = $props()
</script>

<ProgressGroup value={groupValue}>
  <ProgressGroupLabel>Storage</ProgressGroupLabel>
  <ProgressGroupValue />
  <ProgressGroupTrack>
    {#each groupValue as _, index (index)}
      <ProgressGroupIndicator {index} />
    {/each}
  </ProgressGroupTrack>
  {#each groupLabels as label, index (label)}
    <ProgressGroupItem {index}>
      <ProgressGroupItemLabel class={itemClass}>{label}</ProgressGroupItemLabel>
      <ProgressGroupItemValue class={itemClass} />
    </ProgressGroupItem>
  {/each}
</ProgressGroup>
