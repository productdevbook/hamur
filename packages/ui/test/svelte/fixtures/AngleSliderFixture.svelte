<script lang="ts">
  import {
    AngleSlider,
    AngleSliderControl,
    AngleSliderIndicator,
    AngleSliderLabel,
    AngleSliderMarker,
    AngleSliderThumb,
    AngleSliderValue,
  } from '../../../svelte/angle-slider'
  import { dialMarkers, dialValue } from '../../angle-slider-fixture.ts'
</script>

<AngleSlider defaultValue={dialValue}>
  <AngleSliderLabel>Rotation</AngleSliderLabel>
  <AngleSliderControl>
    <AngleSliderIndicator />
    {#each dialMarkers as value (value)}
      <AngleSliderMarker {value} />
    {/each}
    <AngleSliderValue />
    <AngleSliderThumb />
  </AngleSliderControl>
</AngleSlider>
