<script setup lang="ts">
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from '../play'

const produce = [
  {
    value: 'Fruits',
    items: [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
      { value: 'orange', label: 'Orange' },
    ],
  },
  {
    value: 'Vegetables',
    items: [
      { value: 'broccoli', label: 'Broccoli' },
      { value: 'carrot', label: 'Carrot' },
      { value: 'spinach', label: 'Spinach' },
    ],
  },
]
</script>

<template>
  <div class="field">
    <div id="listbox-produce-label" class="listbox-label">Produce</div>
    <Listbox.Root class="listbox" aria-labelledby="listbox-produce-label" v-bind="play('Root')">
      <template v-for="(group, index) in produce" :key="group.value">
        <Listbox.Group class="listbox-group" v-bind="play('Group')">
          <Listbox.GroupLabel class="listbox-group-label" v-bind="play('GroupLabel')">{{
            group.value
          }}</Listbox.GroupLabel>
          <Listbox.Item
            v-for="item in group.items"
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
        </Listbox.Group>
        <Listbox.Separator
          v-if="index < produce.length - 1"
          class="listbox-separator"
          v-bind="play('Separator')"
        />
      </template>
    </Listbox.Root>
  </div>
</template>
