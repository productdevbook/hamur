<script lang="ts">
  import { Slider } from '../../../src/slider'
</script>

<Slider.Root defaultValue={[25, 45]} name="range">
  <Slider.Label>Range</Slider.Label>
  <Slider.Value />
  <Slider.Control>
    <Slider.Track>
      <Slider.Indicator />
      <Slider.Thumb index={0} />
      <Slider.Thumb index={1} />
    </Slider.Track>
  </Slider.Control>
</Slider.Root>
