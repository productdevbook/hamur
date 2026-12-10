<script setup lang="ts">
import { h, useAttrs, useSlots } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'

// `Combobox.Value` renders no element, so it has no `data-slot` (as `Dialog.vue`). Its slots go
// to the Base UI part as they are: it calls the default slot with the value, and shows the
// placeholder or the selected label only when there is none.
const attrs = useAttrs()
const slots = useSlots()

const element = () => h(ComboboxPrimitive.Value, attrs, slots)
</script>

<template>
  <component :is="element()" />
</template>
