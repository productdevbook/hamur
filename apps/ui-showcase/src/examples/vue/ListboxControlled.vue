<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from '../play'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'mango', label: 'Mango' },
]
const value = ref('banana')
const reason = ref('none')
function onValueChange(next: string, details: { reason: string }) {
  value.value = next
  reason.value = details.reason
}
</script>

<template>
  <div class="field">
    <div id="listbox-controlled-label" class="listbox-label">Fruit</div>
    <Listbox.Root
      class="listbox"
      :value="value"
      aria-labelledby="listbox-controlled-label"
      @value-change="onValueChange"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="fruit in fruits"
        :key="fruit.value"
        :value="fruit.value"
        class="listbox-item"
        v-bind="play('Item')"
      >
        <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
          >✓</Listbox.ItemIndicator
        >
        <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
          fruit.label
        }}</Listbox.ItemText>
      </Listbox.Item>
    </Listbox.Root>
    <button class="button" type="button" @click="value = 'mango'">Pick Mango</button>
    <p class="muted">Value: {{ value }}. Last reason: {{ reason }}</p>
  </div>
</template>
