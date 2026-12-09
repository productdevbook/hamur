<script setup lang="ts">
import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '@/components/ui/angle-slider'

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)
</script>

<template>
  <AngleSlider :default-value="120">
    <AngleSliderLabel>Rotation</AngleSliderLabel>
    <AngleSliderControl>
      <AngleSliderIndicator />
      <AngleSliderMarker v-for="value in ticks" :key="value" :value="value" />
      <AngleSliderValue />
      <AngleSliderThumb />
    </AngleSliderControl>
  </AngleSlider>
</template>
