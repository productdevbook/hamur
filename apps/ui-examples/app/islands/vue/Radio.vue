<script setup lang="ts">
import { ref } from 'vue'
import { Radio } from '@hamur/ui-vue/radio'
import { RadioGroup } from '@hamur/ui-vue/radio-group'
import { play } from './_play'

const size = ref('medium')
</script>

<template>
  <div class="stack">
    <RadioGroup
      class="stack"
      default-value="medium"
      @value-change="(next: string) => (size = next)"
    >
      <label class="row">
        <Radio.Root class="radio" value="small" v-bind="play('Root')">
          <Radio.Indicator class="radio-indicator" v-bind="play('Indicator')" />
        </Radio.Root>
        Small
      </label>
      <label class="row">
        <Radio.Root class="radio" value="medium" v-bind="play('Root')">
          <Radio.Indicator class="radio-indicator" v-bind="play('Indicator')" />
        </Radio.Root>
        Medium
      </label>
      <label class="row">
        <Radio.Root class="radio" value="large" disabled v-bind="play('Root')">
          <Radio.Indicator class="radio-indicator" v-bind="play('Indicator')" />
        </Radio.Root>
        Large (sold out)
      </label>
    </RadioGroup>
    <p class="muted">Size: {{ size }}</p>
  </div>
</template>
