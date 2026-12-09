<script setup lang="ts">
import {
  Listbox,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
} from '@/components/ui/listbox'

interface Option {
  value: string
  label: string
  disabled?: boolean
}

const fruits: Option[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'blueberry', label: 'Blueberry', disabled: true },
]

const vegetables: Option[] = [
  { value: 'carrot', label: 'Carrot' },
  { value: 'spinach', label: 'Spinach' },
]
</script>

<!-- shadcn has no Listbox; its box is the Input's and its rows are the Select's items. -->
<template>
  <Listbox aria-label="Produce" default-value="banana" class="w-64">
    <ListboxGroup>
      <ListboxGroupLabel>Fruits</ListboxGroupLabel>
      <ListboxItem
        v-for="fruit in fruits"
        :key="fruit.value"
        :value="fruit.value"
        :disabled="fruit.disabled"
      >
        <ListboxItemText>{{ fruit.label }}</ListboxItemText>
        <ListboxItemIndicator />
      </ListboxItem>
    </ListboxGroup>
    <ListboxSeparator />
    <ListboxGroup>
      <ListboxGroupLabel>Vegetables</ListboxGroupLabel>
      <ListboxItem v-for="vegetable in vegetables" :key="vegetable.value" :value="vegetable.value">
        <ListboxItemText>{{ vegetable.label }}</ListboxItemText>
        <ListboxItemIndicator />
      </ListboxItem>
    </ListboxGroup>
  </Listbox>
</template>
