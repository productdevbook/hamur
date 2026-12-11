<script setup lang="ts">
import { Autocomplete } from '@hamur/ui-vue/autocomplete'
import { play } from './_play'

const tags = ['feature', 'fix', 'bug', 'docs', 'internal', 'mobile', 'performance', 'release']
</script>

<template>
  <Autocomplete.Root :items="tags" v-bind="play('Root')">
    <label class="field">
      <span class="select-label">Search tags</span>
      <Autocomplete.Input class="input" placeholder="e.g. feature" v-bind="play('Input')" />
    </label>
    <Autocomplete.Portal v-bind="play('Portal')">
      <Autocomplete.Positioner
        class="select-positioner"
        :side-offset="6"
        v-bind="play('Positioner')"
      >
        <Autocomplete.Popup class="select-popup combobox-popup" v-bind="play('Popup')">
          <Autocomplete.Empty class="combobox-empty" v-bind="play('Empty')"
            >No tags found.</Autocomplete.Empty
          >
          <Autocomplete.List class="select-list" v-bind="play('List')">
            <Autocomplete.Collection v-slot="tag" v-bind="play('Collection')">
              <Autocomplete.Item
                :key="tag"
                :value="tag"
                class="select-item plain"
                v-bind="play('Item')"
              >
                {{ tag }}
              </Autocomplete.Item>
            </Autocomplete.Collection>
          </Autocomplete.List>
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
</template>
