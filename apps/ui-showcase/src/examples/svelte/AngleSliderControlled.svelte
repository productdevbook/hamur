<script lang="ts">
  import { AngleSlider } from '@hamur/ui-svelte/angle-slider'

  const directions = [0, 45, 90, 135, 180, 225, 270, 315]
  let value = $state(225)
  let reason = $state('none')
</script>

<div class="stack">
  <AngleSlider.Root
    class="angle-slider"
    {value}
    step={5}
    onValueChange={(next, details) => {
      value = next
      reason = details.reason
    }}
  >
    <AngleSlider.Label>Wind direction</AngleSlider.Label>
    <AngleSlider.Control class="angle-slider-control">
      <AngleSlider.Indicator class="angle-slider-indicator" />
      {#each directions as direction (direction)}
        <AngleSlider.Marker class="angle-slider-marker" value={direction} />
      {/each}
      <AngleSlider.Value class="angle-slider-value" />
      <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" />
    </AngleSlider.Control>
  </AngleSlider.Root>
  <p class="muted angle-slider-log">value {value} · reason {reason}</p>
  <button type="button" class="button" onclick={() => (value = 0)}>Point north</button>
</div>
