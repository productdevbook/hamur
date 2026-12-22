<script setup lang="ts">
import { ref, watch } from 'vue'
import { LoadingOverlay } from '@hamur/ui-vue/loading-overlay'
import { play } from './_play'

const ORDERS = [
  'Order 1041, two loaves of rye',
  'Order 1042, a box of cinnamon buns',
  'Order 1043, one sourdough',
  'Order 1044, a birthday cake',
  'Order 1045, six croissants',
  'Order 1046, a bag of coffee',
  'Order 1047, three baguettes',
  'Order 1048, a fruit tart',
  'Order 1049, a seed loaf',
  'Order 1050, two flat breads',
]

const duration = ref(0)
const count = ref(0)

watch(duration, (value, _, onCleanup) => {
  if (!value) return
  const timer = setTimeout(() => {
    duration.value = 0
    count.value++
  }, value)
  onCleanup(() => clearTimeout(timer))
})
</script>

<template>
  <div class="loading-overlay-demo">
    <div class="loading-overlay-scroller" role="region" aria-label="Orders" tabindex="0">
      <LoadingOverlay.Root class="loading-overlay" :loading="duration > 0" v-bind="play('Root')">
        <LoadingOverlay.Content class="loading-overlay-content" v-bind="play('Content')">
          <div class="loading-overlay-buttons">
            <button type="button" class="button" @click="duration = 100">
              Quick refresh
            </button>
            <button type="button" class="button" @click="duration = 2000">
              Slow refresh
            </button>
          </div>
          <ul class="loading-overlay-orders">
            <li v-for="order in ORDERS" :key="order">{{ order }}</li>
          </ul>
        </LoadingOverlay.Content>
        <LoadingOverlay.Overlay class="loading-overlay-veil-tall" v-bind="play('Overlay')">
          <span class="loading-overlay-pinned">
            <span class="loading-overlay-spinner" aria-hidden="true" />
            Refreshing
          </span>
        </LoadingOverlay.Overlay>
      </LoadingOverlay.Root>
    </div>
    <p class="loading-overlay-note">Refreshes finished: {{ count }}</p>
  </div>
</template>
