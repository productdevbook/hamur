<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'mushrooms', label: 'Mushrooms' },
  { value: 'olives', label: 'Olives' },
  { value: 'onions', label: 'Onions' },
  { value: 'peppers', label: 'Peppers' },
  { value: 'tomatoes', label: 'Tomatoes' },
]
const value = ref<string[]>(['cheese', 'olives'])
</script>

<template>
  <div class="field">
    <div id="listbox-toppings-label" class="listbox-label">Toppings</div>
    <Listbox.Root
      class="listbox"
      multiple
      :value="value"
      aria-labelledby="listbox-toppings-label"
      @value-change="(next: string[]) => (value = next)"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="topping in toppings"
        :key="topping.value"
        :value="topping.value"
        class="listbox-item"
        v-bind="play('Item')"
      >
        <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
          >✓</Listbox.ItemIndicator
        >
        <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
          topping.label
        }}</Listbox.ItemText>
      </Listbox.Item>
    </Listbox.Root>
    <p class="muted">Selected: {{ value.join(', ') || 'none' }}</p>
  </div>
</template>
