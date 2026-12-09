<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Combobox } from '@hamur/ui-vue/combobox'

const fruits = ['Apple', 'Banana', 'Cherry']
// The chips part's instance: the anchor resolves it to the chips element.
const chips = useTemplateRef('chips')
</script>

<template>
  <Combobox.Root :items="fruits" multiple default-open>
    <Combobox.Chips ref="chips" data-testid="chips">
      <Combobox.Input data-testid="input" />
    </Combobox.Chips>
    <Combobox.Portal>
      <Combobox.Positioner data-testid="positioner" :anchor="chips">
        <Combobox.Popup>
          <Combobox.List>
            <template #item="item">
              <Combobox.Item :key="item" :value="item">{{ item }}</Combobox.Item>
            </template>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
