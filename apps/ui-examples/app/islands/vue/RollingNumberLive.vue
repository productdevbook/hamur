<script setup lang="ts">
import { ref, watch } from 'vue'
import { RollingNumber } from '@hamur/ui-vue/rolling-number'
import { play } from './_play'

const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
const quotes = [184.2, 184.95, 184.6, 186.1, 199.99, 200.05, 198.4, 185.7]

const running = ref(false)
const tick = ref(0)

watch(running, (value, _, onCleanup) => {
  if (!value) return
  const timer = setInterval(() => (tick.value = (tick.value + 1) % quotes.length), 1500)
  onCleanup(() => clearInterval(timer))
})
</script>

<template>
  <div class="rolling-number-demo">
    <p class="rolling-number-row">
      <span>Share price</span>
      <RollingNumber
        class="rolling-number rolling-number-large rolling-number-tinted"
        :value="quotes[tick]"
        locale="en-US"
        :format="dollars"
        v-bind="play('RollingNumber')"
      />
    </p>
    <button type="button" class="button" @click="running = !running">
      {{ running ? 'Pause updates' : 'Start updates' }}
    </button>
  </div>
</template>
