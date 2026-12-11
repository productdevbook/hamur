<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { CheckboxGroup } from '@hamur/ui-vue/checkbox-group'
import { play } from './_play'

const apples = [
  { value: 'fuji-apple', label: 'Fuji' },
  { value: 'gala-apple', label: 'Gala' },
  { value: 'granny-smith-apple', label: 'Granny Smith' },
]
const value = ref<string[]>([])
</script>

<template>
  <CheckboxGroup
    aria-labelledby="apples-caption"
    class="checkbox-tree"
    :all-values="apples.map((apple) => apple.value)"
    :value="value"
    @value-change="(next: string[]) => (value = next)"
    v-bind="play('CheckboxGroup')"
  >
    <label id="apples-caption" class="row">
      <Checkbox.Root class="checkbox" parent>
        <Checkbox.Indicator class="checkbox-indicator">
          <span class="checkbox-check">✓</span>
          <span class="checkbox-dash">–</span>
        </Checkbox.Indicator>
      </Checkbox.Root>
      Apples
    </label>
    <label v-for="apple in apples" :key="apple.value" class="row nested">
      <Checkbox.Root class="checkbox" :value="apple.value">
        <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
      </Checkbox.Root>
      {{ apple.label }}
    </label>
  </CheckboxGroup>
</template>
