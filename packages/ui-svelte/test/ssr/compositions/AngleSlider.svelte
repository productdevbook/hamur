<script lang="ts">
  import { AngleSlider } from '../../../src/angle-slider'

  const markers = [0, 90, 180, 270]
</script>

<AngleSlider.Root defaultValue={90} name="angle">
  <AngleSlider.Label>Rotation</AngleSlider.Label>
  <AngleSlider.Control>
    <AngleSlider.Indicator />
    {#each markers as value (value)}
      <AngleSlider.Marker {value} />
    {/each}
    <AngleSlider.Thumb />
  </AngleSlider.Control>
  <AngleSlider.Value />
</AngleSlider.Root>
