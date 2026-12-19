<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Progress } from '@hamur/ui-vue/progress'
import { play } from './_play'

const value = ref(0)
const running = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

function stop() {
  clearInterval(timer)
  running.value = false
}

function press() {
  if (running.value) return stop()
  if (value.value >= 100) value.value = 0
  running.value = true
  timer = setInterval(() => {
    value.value = Math.min(100, value.value + 10)
    if (value.value >= 100) stop()
  }, 250)
}

onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="stack">
    <Progress.Root class="range" :value="value" aria-label="report.pdf" v-bind="play('Root')">
      <div class="range-head">
        <Progress.Label v-bind="play('Label')">report.pdf</Progress.Label>
        <Progress.Value class="muted" v-bind="play('Value')" />
      </div>
      <Progress.Track class="range-track" v-bind="play('Track')">
        <Progress.Indicator class="range-fill" v-bind="play('Indicator')" />
      </Progress.Track>
    </Progress.Root>
    <div class="row">
      <button type="button" class="button" @click="press">
        {{ running ? 'Pause' : value >= 100 ? 'Restart' : value > 0 ? 'Resume' : 'Start' }}
      </button>
    </div>
    <p class="muted" role="status">
      {{
        value >= 100
          ? 'Upload complete'
          : running
            ? 'Uploading…'
            : value > 0
              ? 'Paused'
              : 'Ready to upload'
      }}
    </p>
  </div>
</template>
