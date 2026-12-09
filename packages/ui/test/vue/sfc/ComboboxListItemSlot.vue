<script setup lang="ts">
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '../../../vue/combobox'

const fruits = ['Apple', 'Banana', 'Cherry']
</script>

<template>
  <Combobox :items="fruits" default-open>
    <ComboboxInput placeholder="Fruit" />
    <ComboboxContent>
      <ComboboxList>
        <template #item="item">
          <ComboboxItem :key="item" :value="item">{{ item }}</ComboboxItem>
        </template>
      </ComboboxList>
    </ComboboxContent>
  </Combobox>
</template>
