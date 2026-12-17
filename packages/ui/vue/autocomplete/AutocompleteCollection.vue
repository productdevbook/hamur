<script setup lang="ts">
import { h, useSlots } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'

// `Autocomplete.Collection` renders no element, so it has no `data-slot`. Its default slot goes to the
// Base UI part as it is.
const slots = useSlots()

const element = () => h(AutocompletePrimitive.Collection, null, slots)
</script>

<template>
  <component :is="element()" />
</template>
