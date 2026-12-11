<script lang="ts">
  import { AngleSlider } from '@hamur/ui-svelte/angle-slider'
  import { play } from './_play'

  const ticks = Array.from({ length: 12 }, (_, index) => index * 30)
</script>

<AngleSlider.Root class="angle-slider" defaultValue={120} {...play('Root')}>
  <AngleSlider.Label {...play('Label')}>Rotation</AngleSlider.Label>
  <AngleSlider.Control class="angle-slider-control" {...play('Control')}>
    <AngleSlider.Indicator class="angle-slider-indicator" {...play('Indicator')} />
    {#each ticks as value (value)}
      <AngleSlider.Marker class="angle-slider-marker" {value} {...play('Marker')} />
    {/each}
    <AngleSlider.Value class="angle-slider-value" {...play('Value')} />
    <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" {...play('Thumb')} />
  </AngleSlider.Control>
</AngleSlider.Root>
