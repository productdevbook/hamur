<script setup lang="ts">
import { computed, ref } from 'vue'
import { ColorSwatchPicker } from '@hamur/ui-vue/color-swatch-picker'
import { play } from './_play'

const tokens = [
  { name: 'Danger', value: '#e5484d' },
  { name: 'Warning', value: '#f76b15' },
  { name: 'Caution', value: '#ffc53d' },
  { name: 'Success', value: '#46a758' },
  { name: 'Info', value: '#0090ff' },
  { name: 'Brand', value: '#8e4ec6' },
]
const value = ref<string | null>('#0090ff')
const token = computed(() => tokens.find((t) => t.value === value.value))
</script>

<template>
  <div class="field">
    <span id="color-token-label" class="color-swatch-picker-label">Accent token</span>
    <ColorSwatchPicker.Root
      class="color-swatch-picker"
      aria-labelledby="color-token-label"
      :value="value"
      @value-change="(next: string | null) => (value = next)"
      v-bind="play('Root')"
    >
      <ColorSwatchPicker.Item
        v-for="t in tokens"
        :key="t.value"
        :value="t.value"
        :aria-label="t.name"
        class="color-swatch-picker-item"
        v-bind="play('Item')"
      />
    </ColorSwatchPicker.Root>
    <p class="muted">Selected: {{ token ? `${token.name} (${token.value})` : 'none' }}</p>
  </div>
</template>
