<script setup lang="ts">
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'blueberry', label: 'Blueberry' },
  { value: 'grape', label: 'Grape', disabled: true },
  { value: 'mango', label: 'Mango' },
  { value: 'pineapple', label: 'Pineapple' },
]
</script>

<template>
  <div class="field">
    <div id="listbox-fruit-label" class="listbox-label">Favorite fruit</div>
    <Listbox.Root
      class="listbox"
      default-value="banana"
      aria-labelledby="listbox-fruit-label"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="fruit in fruits"
        :key="fruit.value"
        :value="fruit.value"
        :disabled="fruit.disabled"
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
  </div>
</template>
