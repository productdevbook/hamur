<script lang="ts">
  import {
    AngleSlider,
    AngleSliderControl,
    AngleSliderIndicator,
    AngleSliderLabel,
    AngleSliderMarker,
    AngleSliderThumb,
    AngleSliderValue,
  } from '#lib/components/ui/angle-slider/index.js'

  const ticks = Array.from({ length: 12 }, (_, index) => index * 30)
</script>

<AngleSlider defaultValue={120}>
  <AngleSliderLabel>Rotation</AngleSliderLabel>
  <AngleSliderControl>
    <AngleSliderIndicator />
    {#each ticks as value (value)}
      <AngleSliderMarker {value} />
    {/each}
    <AngleSliderValue />
    <AngleSliderThumb />
  </AngleSliderControl>
</AngleSlider>
