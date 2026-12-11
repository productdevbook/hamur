<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { Radio } from '@hamur/ui-vue/radio'
import { RadioGroup } from '@hamur/ui-vue/radio-group'
import { play } from './_play'

const plans = ['free', 'pro', 'team']
const plan = ref('pro')
const locked = ref(false)
</script>

<template>
  <div class="stack">
    <RadioGroup
      class="stack"
      name="plan"
      :value="plan"
      :read-only="locked"
      @value-change="(next: string) => (plan = next)"
      v-bind="play('RadioGroup')"
    >
      <label v-for="name in plans" :key="name" class="row">
        <Radio.Root class="radio" :value="name">
          <Radio.Indicator class="radio-indicator" />
        </Radio.Root>
        {{ name }}
      </label>
    </RadioGroup>
    <label class="row">
      <Checkbox.Root class="checkbox" @checked-change="(next: boolean) => (locked = next)">
        <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
      </Checkbox.Root>
      Lock the choice
    </label>
    <p class="muted">Plan: {{ plan }}</p>
  </div>
</template>
