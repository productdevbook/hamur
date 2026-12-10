<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from '../play'

const colors = [
  { value: 'red', label: 'Red' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
  { value: 'yellow', label: 'Yellow' },
]
const highlighted = ref<string | null>(null)
</script>

<template>
  <div class="field">
    <div id="listbox-color-label" class="listbox-label">Color</div>
    <Listbox.Root
      class="listbox"
      :highlighted-value="highlighted"
      aria-labelledby="listbox-color-label"
      @highlight-change="(next: string | null) => (highlighted = next)"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="color in colors"
        :key="color.value"
        :value="color.value"
        class="listbox-item"
        v-bind="play('Item')"
      >
        <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
          >✓</Listbox.ItemIndicator
        >
        <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
          color.label
        }}</Listbox.ItemText>
      </Listbox.Item>
    </Listbox.Root>
    <p class="muted">Highlighted: {{ highlighted ?? 'none' }}</p>
  </div>
</template>
