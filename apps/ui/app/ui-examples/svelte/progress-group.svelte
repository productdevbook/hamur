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
  } from '#lib/components/ui/progress-group/index.js'

  const stages = ['Upload', 'Process', 'Publish']
</script>

<ProgressGroup value={[40, 20, 0]} class="w-72">
  <ProgressGroupLabel>Uploading</ProgressGroupLabel>
  <ProgressGroupValue />
  <ProgressGroupTrack>
    {#each stages as name, index (name)}
      <ProgressGroupIndicator {index} />
    {/each}
  </ProgressGroupTrack>
  {#each stages as name, index (name)}
    <ProgressGroupItem {index}>
      <ProgressGroupItemLabel>{name}</ProgressGroupItemLabel>
      <ProgressGroupItemValue />
    </ProgressGroupItem>
  {/each}
</ProgressGroup>
