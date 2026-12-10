<script setup lang="ts">
import { Select } from '@hamur/ui-vue/select'
import { play } from '../play'

const groupedProduce = [
  {
    value: 'Fruits',
    items: [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
      { value: 'mango', label: 'Mango' },
      { value: 'kiwi', label: 'Kiwi' },
      { value: 'grape', label: 'Grape' },
      { value: 'orange', label: 'Orange' },
      { value: 'strawberry', label: 'Strawberry' },
      { value: 'watermelon', label: 'Watermelon' },
    ],
  },
  {
    value: 'Vegetables',
    items: [
      { value: 'broccoli', label: 'Broccoli' },
      { value: 'carrot', label: 'Carrot' },
      { value: 'cauliflower', label: 'Cauliflower' },
      { value: 'cucumber', label: 'Cucumber' },
      { value: 'kale', label: 'Kale' },
      { value: 'pepper', label: 'Bell pepper' },
      { value: 'spinach', label: 'Spinach' },
      { value: 'zucchini', label: 'Zucchini' },
    ],
  },
]
</script>

<template>
  <Select.Root :items="groupedProduce" v-bind="play('Root')">
    <div class="field">
      <Select.Label class="select-label" v-bind="play('Label')">Produce</Select.Label>
      <Select.Trigger class="select" v-bind="play('Trigger')">
        <Select.Value class="select-value" placeholder="Select produce" v-bind="play('Value')" />
        <Select.Icon class="select-icon" v-bind="play('Icon')" />
      </Select.Trigger>
    </div>
    <Select.Portal v-bind="play('Portal')">
      <Select.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <Select.Popup class="select-popup" v-bind="play('Popup')">
          <Select.ScrollUpArrow class="select-scroll-arrow" v-bind="play('ScrollUpArrow')" />
          <Select.List class="select-list" v-bind="play('List')">
            <template v-for="(group, index) in groupedProduce" :key="group.value">
              <Select.Group class="select-group" v-bind="play('Group')">
                <Select.GroupLabel class="select-group-label" v-bind="play('GroupLabel')">{{
                  group.value
                }}</Select.GroupLabel>
                <Select.Item
                  v-for="item in group.items"
                  :key="item.value"
                  :value="item.value"
                  class="select-item"
                  v-bind="play('Item')"
                >
                  <Select.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                    >✓</Select.ItemIndicator
                  >
                  <Select.ItemText class="select-item-text" v-bind="play('ItemText')">{{
                    item.label
                  }}</Select.ItemText>
                </Select.Item>
              </Select.Group>
              <Select.Separator
                v-if="index < groupedProduce.length - 1"
                class="select-separator"
                v-bind="play('Separator')"
              />
            </template>
          </Select.List>
          <Select.ScrollDownArrow class="select-scroll-arrow" v-bind="play('ScrollDownArrow')" />
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
</template>
