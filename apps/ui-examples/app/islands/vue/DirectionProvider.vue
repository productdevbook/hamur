<script setup lang="ts">
import { DirectionProvider } from '@hamur/ui-vue/direction-provider'
import { Slider } from '@hamur/ui-vue/slider'
import { play } from './_play'
</script>

<template>
  <DirectionProvider direction="rtl" v-bind="play('DirectionProvider')">
    <div dir="rtl" class="stack">
      <Slider.Root class="slider" :default-value="30" v-bind="play('Root')">
        <div class="slider-head">
          <Slider.Label v-bind="play('Label')">Volume</Slider.Label>
          <Slider.Value class="muted" v-bind="play('Value')" />
        </div>
        <Slider.Control class="slider-control" v-bind="play('Control')">
          <Slider.Track class="slider-track" v-bind="play('Track')">
            <Slider.Indicator class="slider-indicator" v-bind="play('Indicator')" />
            <Slider.Thumb class="slider-thumb" aria-label="Volume" v-bind="play('Thumb')" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <p class="muted">ArrowLeft raises the value and the fill starts at the right edge.</p>
    </div>
  </DirectionProvider>
</template>
