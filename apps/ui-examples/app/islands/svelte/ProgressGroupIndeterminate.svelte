<script lang="ts">
  import { ProgressGroup } from '@hamur/ui-svelte/progress-group'

  const folders = ['Photos', 'Documents']
  let value = $state<number[] | null>(null)
</script>

<div class="stack">
  <ProgressGroup.Root class="range" {value}>
    <div class="range-head">
      <ProgressGroup.Label>Backing up</ProgressGroup.Label>
      <ProgressGroup.Value class="muted" />
    </div>
    <ProgressGroup.Track class="range-track range-group-track">
      {#each folders as folder, index (folder)}
        <ProgressGroup.Indicator class="range-group-fill" {index} />
      {/each}
    </ProgressGroup.Track>
    <div class="range-group-legend">
      {#each folders as folder, index (folder)}
        <ProgressGroup.Item class="range-group-item" {index}>
          <ProgressGroup.ItemLabel>{folder}</ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue class="muted" />
        </ProgressGroup.Item>
      {/each}
    </div>
  </ProgressGroup.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => (value = [30, 20])}>Finish scanning</button>
    <button type="button" class="button" onclick={() => (value = null)}>Scan again</button>
  </div>
</div>
