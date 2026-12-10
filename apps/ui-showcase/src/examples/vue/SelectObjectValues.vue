<script setup lang="ts">
import { Select } from '@hamur/ui-vue/select'
import { play } from '../play'

interface ShippingMethod {
  id: string
  name: string
  duration: string
  price: string
}

const shippingMethods: ShippingMethod[] = [
  { id: 'standard', name: 'Standard', duration: 'Delivers in 4-6 business days', price: '$4.99' },
  { id: 'express', name: 'Express', duration: 'Delivers in 2-3 business days', price: '$9.99' },
  { id: 'overnight', name: 'Overnight', duration: 'Delivers next business day', price: '$19.99' },
]
</script>

<template>
  <Select.Root
    :default-value="shippingMethods[0]"
    :item-to-string-value="(item: ShippingMethod) => item.id"
    v-bind="play('Root')"
  >
    <div class="field">
      <Select.Label class="select-label" v-bind="play('Label')">Shipping method</Select.Label>
      <Select.Trigger class="select select-tall" v-bind="play('Trigger')">
        <Select.Value v-slot="method" class="select-value" v-bind="play('Value')">
          <span class="select-value-text">
            <span>{{ method.name }}</span>
            <span class="select-value-secondary">{{ method.duration }} ({{ method.price }})</span>
          </span>
        </Select.Value>
        <Select.Icon class="select-icon" v-bind="play('Icon')" />
      </Select.Trigger>
    </div>
    <Select.Portal v-bind="play('Portal')">
      <Select.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <Select.Popup class="select-popup" v-bind="play('Popup')">
          <Select.ScrollUpArrow class="select-scroll-arrow" v-bind="play('ScrollUpArrow')" />
          <Select.List class="select-list" v-bind="play('List')">
            <Select.Item
              v-for="method in shippingMethods"
              :key="method.id"
              :value="method"
              class="select-item"
              v-bind="play('Item')"
            >
              <Select.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                >✓</Select.ItemIndicator
              >
              <Select.ItemText class="select-item-text select-value-text" v-bind="play('ItemText')">
                <span>{{ method.name }}</span>
                <span class="select-value-secondary"
                  >{{ method.duration }} ({{ method.price }})</span
                >
              </Select.ItemText>
            </Select.Item>
          </Select.List>
          <Select.ScrollDownArrow class="select-scroll-arrow" v-bind="play('ScrollDownArrow')" />
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
</template>
