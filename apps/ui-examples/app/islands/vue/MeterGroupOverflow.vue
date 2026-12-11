<script setup lang="ts">
import { computed, ref } from 'vue'
import { MeterGroup } from '@hamur/ui-vue/meter-group'

const categories = ['Rent', 'Food', 'Travel']
const format: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}
const travel = ref(200)
const value = computed(() => [1200, 500, travel.value])
</script>

<template>
  <div class="stack">
    <MeterGroup.Root class="range" :value="value" :max="2000" :format="format">
      <div class="range-head">
        <MeterGroup.Label>Spent of $2,000</MeterGroup.Label>
        <MeterGroup.Value class="muted range-group-value" />
      </div>
      <MeterGroup.Track class="range-track range-group-track">
        <MeterGroup.Indicator
          v-for="(category, index) in categories"
          :key="category"
          class="range-group-fill"
          :index="index"
        />
      </MeterGroup.Track>
      <div class="range-group-legend">
        <MeterGroup.Item
          v-for="(category, index) in categories"
          :key="category"
          class="range-group-item"
          :index="index"
        >
          <MeterGroup.ItemLabel>{{ category }}</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue class="muted" />
        </MeterGroup.Item>
      </div>
    </MeterGroup.Root>
    <div class="row">
      <button type="button" class="button" @click="travel = 600">Book a trip</button>
      <button type="button" class="button" @click="travel = 200">Cancel the trip</button>
    </div>
  </div>
</template>
