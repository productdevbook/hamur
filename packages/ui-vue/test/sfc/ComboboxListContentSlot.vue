<script setup lang="ts">
import { Combobox } from '@hamur/ui-vue/combobox'

const fruits = ['Apple', 'Banana', 'Cherry']
</script>

<template>
  <Combobox.Root :items="fruits" default-open>
    <Combobox.Input data-testid="input" />
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.List data-testid="list">
            <Combobox.Collection v-slot="item">
              <Combobox.Item :key="item" :value="item">{{ item }}</Combobox.Item>
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
