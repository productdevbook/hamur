<script setup lang="ts">
import { Slider } from '@hamur/ui-vue/slider'
</script>

<template>
  <Slider.Root orientation="vertical" :default-value="35">
    <Slider.Control class="slider-control">
      <Slider.Track class="slider-track">
        <Slider.Indicator class="slider-indicator" />
        <Slider.Thumb aria-label="Volume" class="slider-thumb" />
      </Slider.Track>
    </Slider.Control>
  </Slider.Root>
</template>
