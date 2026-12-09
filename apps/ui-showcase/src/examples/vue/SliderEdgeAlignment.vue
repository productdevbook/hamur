<script setup lang="ts">
import { Slider } from '@hamur/ui-vue/slider'
</script>

<template>
  <Slider.Root class="slider" thumb-alignment="edge" :default-value="25">
    <Slider.Control class="slider-control">
      <Slider.Track class="slider-track">
        <Slider.Indicator class="slider-indicator" />
        <Slider.Thumb aria-label="Volume" class="slider-thumb" />
      </Slider.Track>
    </Slider.Control>
  </Slider.Root>
</template>
