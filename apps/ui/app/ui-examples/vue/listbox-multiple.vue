<script setup lang="ts">
import {
  Listbox,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
} from '@/components/ui/listbox'

const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'mushrooms', label: 'Mushrooms' },
  { value: 'olives', label: 'Olives' },
  { value: 'onions', label: 'Onions' },
]
</script>

<!-- shadcn has no Listbox; its box is the Input's and its rows are the Select's items. -->
<template>
  <Listbox aria-label="Toppings" multiple :default-value="['cheese', 'olives']" class="w-64">
    <ListboxItem v-for="topping in toppings" :key="topping.value" :value="topping.value">
      <ListboxItemText>{{ topping.label }}</ListboxItemText>
      <ListboxItemIndicator keep-mounted />
    </ListboxItem>
  </Listbox>
</template>
