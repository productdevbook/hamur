<script setup lang="ts">
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

const shipping = [
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
  { value: 'overnight', label: 'Overnight' },
]
const days = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'saturday', label: 'Saturday', disabled: true },
  { value: 'sunday', label: 'Sunday', disabled: true },
]
</script>

<template>
  <div class="stack">
    <div class="field">
      <div id="listbox-shipping-label" class="listbox-label">Shipping (disabled)</div>
      <Listbox.Root
        class="listbox"
        disabled
        default-value="standard"
        aria-labelledby="listbox-shipping-label"
        v-bind="play('Root')"
      >
        <Listbox.Item
          v-for="item in shipping"
          :key="item.value"
          :value="item.value"
          class="listbox-item"
          v-bind="play('Item')"
        >
          <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
            >✓</Listbox.ItemIndicator
          >
          <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
            item.label
          }}</Listbox.ItemText>
        </Listbox.Item>
      </Listbox.Root>
    </div>
    <div class="field">
      <div id="listbox-day-label" class="listbox-label">Delivery day</div>
      <Listbox.Root class="listbox" aria-labelledby="listbox-day-label" v-bind="play('Root')">
        <Listbox.Item
          v-for="item in days"
          :key="item.value"
          :value="item.value"
          :disabled="item.disabled"
          class="listbox-item"
          v-bind="play('Item')"
        >
          <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
            >✓</Listbox.ItemIndicator
          >
          <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
            item.label
          }}</Listbox.ItemText>
        </Listbox.Item>
      </Listbox.Root>
    </div>
  </div>
</template>
