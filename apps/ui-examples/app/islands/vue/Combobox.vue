<script setup lang="ts">
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from './_play'

const fruits = ['Apple', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango', 'Orange', 'Peach', 'Pear']
</script>

<template>
  <Combobox.Root :items="fruits" v-bind="play('Root')">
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
            <Combobox.Collection v-slot="fruit" v-bind="play('Collection')">
              <Combobox.Item :key="fruit" :value="fruit" class="select-item" v-bind="play('Item')">
                <Combobox.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                  >✓</Combobox.ItemIndicator
                >
                <span class="select-item-text">{{ fruit }}</span>
              </Combobox.Item>
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
