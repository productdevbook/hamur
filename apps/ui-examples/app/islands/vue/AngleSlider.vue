<script setup lang="ts">
import { AngleSlider } from '@hamur/ui-vue/angle-slider'
import { play } from './_play'

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)
</script>

<template>
  <AngleSlider.Root class="angle-slider" :default-value="120" v-bind="play('Root')">
    <AngleSlider.Label v-bind="play('Label')">Rotation</AngleSlider.Label>
    <AngleSlider.Control class="angle-slider-control" v-bind="play('Control')">
      <AngleSlider.Indicator class="angle-slider-indicator" v-bind="play('Indicator')" />
      <AngleSlider.Marker
        v-for="value in ticks"
        :key="value"
        class="angle-slider-marker"
        :value="value"
        v-bind="play('Marker')"
      />
      <AngleSlider.Value class="angle-slider-value" v-bind="play('Value')" />
      <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" v-bind="play('Thumb')" />
    </AngleSlider.Control>
  </AngleSlider.Root>
</template>
