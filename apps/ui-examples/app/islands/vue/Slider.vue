<script setup lang="ts">
import { Slider } from '@hamur/ui-vue/slider'
import { play } from './_play'
</script>

<template>
  <div class="stack">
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
    <Slider.Root
      class="slider"
      :default-value="[20, 60]"
      :min-steps-between-values="5"
      v-bind="play('Root')"
    >
      <div class="slider-head">
        <Slider.Label v-bind="play('Label')">Price range</Slider.Label>
        <Slider.Value class="muted" v-bind="play('Value')" />
      </div>
      <Slider.Control class="slider-control" v-bind="play('Control')">
        <Slider.Track class="slider-track" v-bind="play('Track')">
          <Slider.Indicator class="slider-indicator" v-bind="play('Indicator')" />
          <Slider.Thumb
            class="slider-thumb"
            :index="0"
            aria-label="Minimum price"
            v-bind="play('Thumb')"
          />
          <Slider.Thumb
            class="slider-thumb"
            :index="1"
            aria-label="Maximum price"
            v-bind="play('Thumb')"
          />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  </div>
</template>
