<script setup lang="ts">
import { Select } from '@hamur/ui-vue/select'
import { play } from '../play'

const apples = [
  { label: 'Gala', value: 'gala' },
  { label: 'Fuji', value: 'fuji' },
  { label: 'Honeycrisp', value: 'honeycrisp' },
  { label: 'Granny Smith', value: 'granny-smith' },
  { label: 'Pink Lady', value: 'pink-lady' },
]
</script>

<template>
  <Select.Root :items="apples" v-bind="play('Root')">
    <div class="field">
      <Select.Label class="select-label" v-bind="play('Label')">Apple</Select.Label>
      <Select.Trigger class="select" v-bind="play('Trigger')">
        <Select.Value class="select-value" placeholder="Select apple" v-bind="play('Value')" />
        <Select.Icon class="select-icon" v-bind="play('Icon')" />
      </Select.Trigger>
    </div>
    <Select.Portal v-bind="play('Portal')">
      <Select.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <Select.Popup class="select-popup" v-bind="play('Popup')">
          <Select.ScrollUpArrow class="select-scroll-arrow" v-bind="play('ScrollUpArrow')" />
          <Select.List class="select-list" v-bind="play('List')">
            <Select.Item
              v-for="apple in apples"
              :key="apple.value"
              :value="apple.value"
              class="select-item"
              v-bind="play('Item')"
            >
              <Select.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                >✓</Select.ItemIndicator
              >
              <Select.ItemText class="select-item-text" v-bind="play('ItemText')">{{
                apple.label
              }}</Select.ItemText>
            </Select.Item>
          </Select.List>
          <Select.ScrollDownArrow class="select-scroll-arrow" v-bind="play('ScrollDownArrow')" />
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
</template>
