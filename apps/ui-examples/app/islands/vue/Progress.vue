<script setup lang="ts">
import { ref } from 'vue'
import { Progress } from '@hamur/ui-vue/progress'
import { play } from './_play'

const value = ref<number | null>(20)
</script>

<template>
  <div class="stack">
    <Progress.Root class="range" :value="value" v-bind="play('Root')">
      <div class="range-head">
        <Progress.Label v-bind="play('Label')">Uploading</Progress.Label>
        <Progress.Value class="muted" v-bind="play('Value')" />
      </div>
      <Progress.Track class="range-track" v-bind="play('Track')">
        <Progress.Indicator class="range-fill" v-bind="play('Indicator')" />
      </Progress.Track>
    </Progress.Root>
    <div class="row">
      <button type="button" class="button" @click="value = Math.min(100, (value ?? 0) + 20)">
        Add 20
      </button>
      <button type="button" class="button" @click="value = null">Indeterminate</button>
      <button type="button" class="button" @click="value = 20">Reset</button>
    </div>
  </div>
</template>
