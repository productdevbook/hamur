<script setup lang="ts">
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from '../play'

interface Produce {
  id: string
  label: string
  group: 'Fruits' | 'Vegetables'
}

interface ProduceGroup {
  value: string
  items: Produce[]
}

const produceData: Produce[] = [
  { id: 'fruit-apple', label: 'Apple', group: 'Fruits' },
  { id: 'fruit-banana', label: 'Banana', group: 'Fruits' },
  { id: 'fruit-mango', label: 'Mango', group: 'Fruits' },
  { id: 'fruit-kiwi', label: 'Kiwi', group: 'Fruits' },
  { id: 'fruit-grape', label: 'Grape', group: 'Fruits' },
  { id: 'fruit-orange', label: 'Orange', group: 'Fruits' },
  { id: 'fruit-strawberry', label: 'Strawberry', group: 'Fruits' },
  { id: 'fruit-watermelon', label: 'Watermelon', group: 'Fruits' },
  { id: 'veg-broccoli', label: 'Broccoli', group: 'Vegetables' },
  { id: 'veg-carrot', label: 'Carrot', group: 'Vegetables' },
  { id: 'veg-cauliflower', label: 'Cauliflower', group: 'Vegetables' },
  { id: 'veg-cucumber', label: 'Cucumber', group: 'Vegetables' },
  { id: 'veg-kale', label: 'Kale', group: 'Vegetables' },
  { id: 'veg-pepper', label: 'Bell pepper', group: 'Vegetables' },
  { id: 'veg-spinach', label: 'Spinach', group: 'Vegetables' },
  { id: 'veg-zucchini', label: 'Zucchini', group: 'Vegetables' },
]

function groupProduce(items: Produce[]): ProduceGroup[] {
  const groups: Record<string, Produce[]> = {}
  for (const item of items) (groups[item.group] ??= []).push(item)
  return ['Fruits', 'Vegetables'].map((value) => ({ value, items: groups[value] ?? [] }))
}

const groupedProduce = groupProduce(produceData)
</script>

<template>
  <Combobox.Root :items="groupedProduce" v-bind="play('Root')">
    <label class="field">
      <span class="select-label">Select produce</span>
      <Combobox.InputGroup class="combobox" v-bind="play('InputGroup')">
        <Combobox.Input class="combobox-input" placeholder="e.g. Mango" v-bind="play('Input')" />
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
            >No produce found.</Combobox.Empty
          >
          <Combobox.List class="select-list" v-bind="play('List')">
            <Combobox.Collection v-slot="group: ProduceGroup" v-bind="play('Collection')">
              <Combobox.Group
                :key="group.value"
                :items="group.items"
                class="select-group"
                v-bind="play('Group')"
              >
                <Combobox.GroupLabel class="select-group-label" v-bind="play('GroupLabel')">{{
                  group.value
                }}</Combobox.GroupLabel>
                <Combobox.Collection v-slot="item: Produce">
                  <Combobox.Item
                    :key="item.id"
                    :value="item"
                    class="select-item"
                    v-bind="play('Item')"
                  >
                    <Combobox.ItemIndicator
                      class="select-item-indicator"
                      v-bind="play('ItemIndicator')"
                      >✓</Combobox.ItemIndicator
                    >
                    <span class="select-item-text">{{ item.label }}</span>
                  </Combobox.Item>
                </Combobox.Collection>
              </Combobox.Group>
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
