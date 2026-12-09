<script lang="ts">
  import { ProgressGroup } from '@hamur/ui-svelte/progress-group'
  import { play } from '../play'

  const stages = ['Upload', 'Process', 'Publish']
  const steps = [
    [20, 0, 0],
    [40, 0, 0],
    [40, 20, 0],
    [40, 35, 0],
    [40, 35, 15],
    [40, 35, 25],
  ]
  let step = $state(0)
</script>

<div class="stack">
  <ProgressGroup.Root class="range" value={steps[step]} {...play('Root')}>
    <div class="range-head">
      <ProgressGroup.Label {...play('Label')}>Publishing the video</ProgressGroup.Label>
      <ProgressGroup.Value class="muted" {...play('Value')} />
    </div>
    <ProgressGroup.Track class="range-track range-group-track" {...play('Track')}>
      {#each stages as stage, index (stage)}
        <ProgressGroup.Indicator class="range-group-fill" {index} {...play('Indicator')} />
      {/each}
    </ProgressGroup.Track>
    <div class="range-group-legend">
      {#each stages as stage, index (stage)}
        <ProgressGroup.Item class="range-group-item" {index} {...play('Item')}>
          <ProgressGroup.ItemLabel {...play('ItemLabel')}>{stage}</ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue class="muted" {...play('ItemValue')} />
        </ProgressGroup.Item>
      {/each}
    </div>
  </ProgressGroup.Root>
  <div class="row">
    <button
      type="button"
      class="button"
      onclick={() => (step = Math.min(steps.length - 1, step + 1))}
    >
      Next step
    </button>
    <button type="button" class="button" onclick={() => (step = 0)}>Reset</button>
  </div>
</div>
