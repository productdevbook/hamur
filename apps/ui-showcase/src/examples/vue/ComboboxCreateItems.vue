<script setup lang="ts">
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from '../play'

interface Fruit {
  id: string
  name: string
}

const fruits: Fruit[] = [
  { id: 'apple', name: 'Apple' },
  { id: 'banana', name: 'Banana' },
  { id: 'orange', name: 'Orange' },
  { id: 'pineapple', name: 'Pineapple' },
  { id: 'grape', name: 'Grape' },
  { id: 'mango', name: 'Mango' },
  { id: 'strawberry', name: 'Strawberry' },
  { id: 'blueberry', name: 'Blueberry' },
  { id: 'raspberry', name: 'Raspberry' },
  { id: 'blackberry', name: 'Blackberry' },
  { id: 'cherry', name: 'Cherry' },
  { id: 'peach', name: 'Peach' },
  { id: 'pear', name: 'Pear' },
  { id: 'plum', name: 'Plum' },
  { id: 'kiwi', name: 'Kiwi' },
  { id: 'watermelon', name: 'Watermelon' },
]

// The value is the id, the label the name.
const items = Combobox.createItems(fruits, {
  getValue: (fruit: Fruit) => fruit.id,
  getLabel: (fruit: Fruit) => fruit.name,
})
</script>

<template>
  <Combobox.Root :items="items" default-value="banana" v-bind="play('Root')">
    <label class="field">
      <span class="select-label">Choose a fruit</span>
      <Combobox.InputGroup class="combobox" v-bind="play('InputGroup')">
        <Combobox.Input class="combobox-input" placeholder="e.g. Apple" v-bind="play('Input')" />
        <Combobox.Clear class="combobox-button" aria-label="Clear selection" v-bind="play('Clear')"
          >×</Combobox.Clear
        >
        <Combobox.Trigger class="combobox-button" aria-label="Open popup" v-bind="play('Trigger')">
          <Combobox.Icon class="select-icon" v-bind="play('Icon')" />
        </Combobox.Trigger>
      </Combobox.InputGroup>
    </label>
    <Combobox.Portal v-bind="play('Portal')">
      <Combobox.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <Combobox.Popup class="select-popup combobox-popup" v-bind="play('Popup')">
          <Combobox.Empty class="combobox-empty" v-bind="play('Empty')"
            >No fruits found.</Combobox.Empty
          >
          <Combobox.List class="select-list" v-bind="play('List')">
            <Combobox.Collection v-slot="item: Fruit" v-bind="play('Collection')">
              <Combobox.Item
                :key="item.id"
                :value="item.id"
                class="select-item"
                v-bind="play('Item')"
              >
                <Combobox.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                  >✓</Combobox.ItemIndicator
                >
                <span class="select-item-text">{{ item.name }}</span>
              </Combobox.Item>
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
