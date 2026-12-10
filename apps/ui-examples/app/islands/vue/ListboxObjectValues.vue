<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

interface Method {
  id: string
  name: string
  days: string
}

const methods: Method[] = [
  { id: 'standard', name: 'Standard', days: '5 to 7 days' },
  { id: 'express', name: 'Express', days: '2 days' },
  { id: 'overnight', name: 'Overnight', days: 'Next day' },
]
// A copy, not the item itself: isItemEqualToValue matches it by id.
const value = ref<Method>({ ...methods[1] })
const isItemEqualToValue = (item: Method, current: Method) => item.id === current.id
const itemToStringValue = (item: Method) => item.id
</script>

<template>
  <div class="field">
    <div id="listbox-method-label" class="listbox-label">Shipping method</div>
    <Listbox.Root
      class="listbox"
      name="shipping"
      :value="value"
      :is-item-equal-to-value="isItemEqualToValue"
      :item-to-string-value="itemToStringValue"
      aria-labelledby="listbox-method-label"
      @value-change="(next: Method) => (value = next)"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="method in methods"
        :key="method.id"
        :value="method"
        :label="method.name"
        class="listbox-item"
        v-bind="play('Item')"
      >
        <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
          >✓</Listbox.ItemIndicator
        >
        <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')"
          >{{ method.name }} <span class="muted">{{ method.days }}</span></Listbox.ItemText
        >
      </Listbox.Item>
    </Listbox.Root>
    <p class="muted">Value: {{ value.name }}. Submits shipping={{ value.id }}</p>
  </div>
</template>
