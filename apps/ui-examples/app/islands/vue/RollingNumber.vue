<script setup lang="ts">
import { ref } from 'vue'
import { RollingNumber } from '@hamur/ui-vue/rolling-number'
import { play } from './_play'

const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
const seats = ref(4)
</script>

<template>
  <div class="rolling-number-demo">
    <div class="rolling-number-row">
      <button
        type="button"
        class="button"
        aria-label="Remove a seat"
        :aria-disabled="seats === 1"
        @click="seats = Math.max(1, seats - 1)"
      >
        −
      </button>
      <span>
        <RollingNumber class="rolling-number" :value="seats" locale="en-US" v-bind="play('RollingNumber')" />
        {{ seats === 1 ? 'seat' : 'seats' }}
      </span>
      <button type="button" class="button" aria-label="Add a seat" @click="seats += 1">+</button>
    </div>
    <p class="rolling-number-row">
      <span>Total per month</span>
      <RollingNumber
        class="rolling-number rolling-number-large"
        :value="seats * 12.5"
        locale="en-US"
        :format="dollars"
        announce
        v-bind="play('RollingNumber')"
      />
    </p>
  </div>
</template>
