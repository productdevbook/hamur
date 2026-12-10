<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { CheckboxGroup } from '@hamur/ui-vue/checkbox-group'
import { play } from '../play'

const fruits = ['apple', 'banana', 'cherry']
const value = ref<string[]>(['banana'])
</script>

<template>
  <div class="stack">
    <CheckboxGroup
      class="stack"
      :all-values="fruits"
      :value="value"
      @value-change="(next: string[]) => (value = next)"
      v-bind="play('CheckboxGroup')"
    >
      <label class="row">
        <Checkbox.Root class="checkbox" parent>
          <Checkbox.Indicator class="checkbox-indicator"><span class="checkbox-check">✓</span><span class="checkbox-dash">–</span></Checkbox.Indicator>
        </Checkbox.Root>
        All fruit
      </label>
      <label v-for="fruit in fruits" :key="fruit" class="row nested">
        <Checkbox.Root class="checkbox" :value="fruit">
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        {{ fruit }}
      </label>
    </CheckboxGroup>
    <p class="muted">Selected: {{ value.join(', ') || 'none' }}</p>
  </div>
</template>
