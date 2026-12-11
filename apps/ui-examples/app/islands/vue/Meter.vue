<script setup lang="ts">
import { ref } from 'vue'
import { Meter } from '@hamur/ui-vue/meter'
import { play } from './_play'

const value = ref(24)
</script>

<template>
  <div class="stack">
    <Meter.Root class="range" :value="value" v-bind="play('Root')">
      <div class="range-head">
        <Meter.Label v-bind="play('Label')">Storage used</Meter.Label>
        <Meter.Value class="muted" v-bind="play('Value')" />
      </div>
      <Meter.Track class="range-track" v-bind="play('Track')">
        <Meter.Indicator class="range-fill" v-bind="play('Indicator')" />
      </Meter.Track>
    </Meter.Root>
    <div class="row">
      <button type="button" class="button" @click="value = Math.max(0, value - 10)">Free 10</button>
      <button type="button" class="button" @click="value = Math.min(100, value + 10)">
        Use 10
      </button>
    </div>
  </div>
</template>
