<script lang="ts">
  import { Slider } from '@hamur/ui-svelte/slider'
</script>

<Slider.Root orientation="vertical" defaultValue={35}>
  <Slider.Control class="slider-control">
    <Slider.Track class="slider-track">
      <Slider.Indicator class="slider-indicator" />
      <Slider.Thumb aria-label="Volume" class="slider-thumb" />
    </Slider.Track>
  </Slider.Control>
</Slider.Root>
