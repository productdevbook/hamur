<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { commandListClassName } from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The slots go to the Base UI part as they are (as `ComboboxList`): the default slot renders once,
// as children, and the `item` slot (`<template #item="group">`) once for each filtered item or
// group, as React's function child; a group's `items` are already filtered.
const slots = useSlots() as { default?: Slot; item?: Slot }

const element = () =>
  h(
    AutocompletePrimitive.List,
    { 'data-slot': 'command-list', class: cn(commandListClassName, props.class) },
    { default: slots.default, item: slots.item },
  )
</script>

<template>
  <component :is="element()" />
</template>
