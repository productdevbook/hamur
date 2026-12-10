<script lang="ts">
  import { MeterGroup } from '@hamur/ui-svelte/meter-group'
  import { play } from './_play'

  const kinds = ['Apps', 'Photos', 'System']
  let value = $state([20, 35, 12])
  const changePhotos = (by: number) => {
    const [apps, photos, system] = value
    value = [apps, Math.max(0, Math.min(100 - apps - system, photos + by)), system]
  }
</script>

<div class="stack">
  <MeterGroup.Root class="range" {value} {...play('Root')}>
    <div class="range-head">
      <MeterGroup.Label {...play('Label')}>Storage used</MeterGroup.Label>
      <MeterGroup.Value class="muted" {...play('Value')} />
    </div>
    <MeterGroup.Track class="range-track range-group-track" {...play('Track')}>
      {#each kinds as kind, index (kind)}
        <MeterGroup.Indicator class="range-group-fill" {index} {...play('Indicator')} />
      {/each}
    </MeterGroup.Track>
    <div class="range-group-legend">
      {#each kinds as kind, index (kind)}
        <MeterGroup.Item class="range-group-item" {index} {...play('Item')}>
          <MeterGroup.ItemLabel {...play('ItemLabel')}>{kind}</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue class="muted" {...play('ItemValue')} />
        </MeterGroup.Item>
      {/each}
    </div>
  </MeterGroup.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => changePhotos(-10)}>Delete photos</button>
    <button type="button" class="button" onclick={() => changePhotos(10)}>Import photos</button>
  </div>
</div>
