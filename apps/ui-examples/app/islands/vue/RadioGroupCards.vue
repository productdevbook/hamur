<script setup lang="ts">
import { ref } from 'vue'
import { Radio } from '@hamur/ui-vue/radio'
import { RadioGroup } from '@hamur/ui-vue/radio-group'
import { play } from './_play'

const options = [
  { value: 'standard', title: 'Standard', detail: '5 to 7 days · Free' },
  { value: 'express', title: 'Express', detail: '2 days · $9' },
  { value: 'overnight', title: 'Overnight', detail: 'Next morning · $24' },
]
const delivery = ref('standard')
</script>

<template>
  <div class="stack">
    <RadioGroup
      class="stack"
      aria-label="Delivery speed"
      :value="delivery"
      @value-change="(next: string) => (delivery = next)"
      v-bind="play('RadioGroup')"
    >
      <label v-for="option in options" :key="option.value" class="radio-card">
        <Radio.Root
          class="radio"
          :value="option.value"
          :aria-label="option.title"
          v-bind="play('Root')"
        >
          <Radio.Indicator class="radio-indicator" v-bind="play('Indicator')" />
        </Radio.Root>
        <span class="radio-card-text">
          <span class="radio-card-title">{{ option.title }}</span>
          <span class="muted">{{ option.detail }}</span>
        </span>
      </label>
    </RadioGroup>
    <p class="muted">Delivery: {{ delivery }}</p>
  </div>
</template>
