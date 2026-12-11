<script lang="ts">
  import { Slider } from '@hamur/ui-svelte/slider'

  const MIN = 0
  const MAX = 100
  const MARKS = [0, 25, 50, 75, 100]

  function valueToPercent(value: number) {
    return ((value - MIN) / (MAX - MIN)) * 100
  }
</script>

<Slider.Root class="slider" defaultValue={40} min={MIN} max={MAX}>
  <Slider.Control class="slider-control">
    <Slider.Track class="slider-track">
      <Slider.Indicator class="slider-indicator" />
      {#each MARKS as mark (mark)}
        <div aria-hidden="true" class="slider-mark" style:left="{valueToPercent(mark)}%"></div>
      {/each}
      <Slider.Thumb aria-label="Volume" class="slider-thumb" />
    </Slider.Track>
  </Slider.Control>
  <div class="slider-mark-labels" aria-hidden="true">
    {#each MARKS as mark (mark)}
      <span class="slider-mark-label" style:left="{valueToPercent(mark)}%">{mark}</span>
    {/each}
  </div>
</Slider.Root>
