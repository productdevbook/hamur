<script setup lang="ts">
import { h, useSlots } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'

// `Combobox.Collection` renders no element, so it has no `data-slot` (as `Dialog.vue`). Its
// default slot goes to the Base UI part as it is, which calls it with each item and its index.
const slots = useSlots()

const element = () => h(ComboboxPrimitive.Collection, null, slots)
</script>

<template>
  <component :is="element()" />
</template>
