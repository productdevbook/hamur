<script setup lang="ts">
import {
  Combobox,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from '../../../vue/combobox'

const fruits = ['Apple', 'Banana', 'Cherry']
const anchor = useComboboxAnchor()
defineExpose({ anchor })
</script>

<template>
  <Combobox :items="fruits" multiple default-open>
    <ComboboxChips ref="anchor">
      <ComboboxChipsInput />
    </ComboboxChips>
    <ComboboxContent :anchor="anchor">
      <ComboboxList>
        <template #item="item">
          <ComboboxItem :key="item" :value="item">{{ item }}</ComboboxItem>
        </template>
      </ComboboxList>
    </ComboboxContent>
  </Combobox>
</template>
