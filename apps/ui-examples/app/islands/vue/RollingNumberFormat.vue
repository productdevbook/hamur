<script setup lang="ts">
import { computed, ref } from 'vue'
import { RollingNumber } from '@hamur/ui-vue/rolling-number'
import { play } from './_play'

const compact: Intl.NumberFormatOptions = { notation: 'compact', maximumFractionDigits: 1 }
const euros: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR' }
const percent: Intl.NumberFormatOptions = { style: 'percent' }

const weeks = [
  { followers: 12800, sales: 1299.5, returning: 0.42, visits: 1234567 },
  { followers: 13200, sales: 999, returning: 0.57, visits: 1300002 },
  { followers: 1200000, sales: 10450.9, returning: 0.39, visits: 999999 },
]

const index = ref(0)
const week = computed(() => weeks[index.value])
</script>

<template>
  <div class="rolling-number-demo">
    <dl class="rolling-number-list">
      <div class="rolling-number-row">
        <dt>Followers</dt>
        <dd>
          <RollingNumber
            class="rolling-number"
            :value="week.followers"
            locale="en-US"
            :format="compact"
            v-bind="play('RollingNumber')"
          />
        </dd>
      </div>
      <div class="rolling-number-row">
        <dt>Sales in Germany</dt>
        <dd>
          <RollingNumber
            class="rolling-number"
            :value="week.sales"
            locale="de-DE"
            :format="euros"
            v-bind="play('RollingNumber')"
          />
        </dd>
      </div>
      <div class="rolling-number-row">
        <dt>Returning readers</dt>
        <dd>
          <RollingNumber
            class="rolling-number"
            :value="week.returning"
            locale="en-US"
            :format="percent"
            v-bind="play('RollingNumber')"
          />
        </dd>
      </div>
      <div class="rolling-number-row">
        <dt>Visits in India</dt>
        <dd>
          <RollingNumber
            class="rolling-number"
            :value="week.visits"
            locale="en-IN"
            v-bind="play('RollingNumber')"
          />
        </dd>
      </div>
    </dl>
    <button type="button" class="button" @click="index = (index + 1) % weeks.length">
      Next week
    </button>
  </div>
</template>
