<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridActiveCellClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    AvailabilityGridPrimitive.ActiveCell,
    {
      'data-slot': 'availability-grid-active-cell',
      class: cn(availabilityGridActiveCellClassName, props.class),
    },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
