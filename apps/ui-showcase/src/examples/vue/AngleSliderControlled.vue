<script setup lang="ts">
import { ref } from 'vue'
import { AngleSlider } from '@hamur/ui-vue/angle-slider'

const directions = [0, 45, 90, 135, 180, 225, 270, 315]
const value = ref(225)
const reason = ref('none')
const onValueChange = (_next: number, details: { reason: string }) => {
  reason.value = details.reason
}
</script>

<template>
  <div class="stack">
    <AngleSlider.Root
      class="angle-slider"
      v-model:value="value"
      :step="5"
      @value-change="onValueChange"
    >
      <AngleSlider.Label>Wind direction</AngleSlider.Label>
      <AngleSlider.Control class="angle-slider-control">
        <AngleSlider.Indicator class="angle-slider-indicator" />
        <AngleSlider.Marker
          v-for="direction in directions"
          :key="direction"
          class="angle-slider-marker"
          :value="direction"
        />
        <AngleSlider.Value class="angle-slider-value" />
        <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" />
      </AngleSlider.Control>
    </AngleSlider.Root>
    <p class="muted angle-slider-log">value {{ value }} · reason {{ reason }}</p>
    <button type="button" class="button" @click="value = 0">Point north</button>
  </div>
</template>
