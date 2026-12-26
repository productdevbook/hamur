<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridCellClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { AvailabilityDay } from '@hamur/ui-vue/availability-grid'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ day: AvailabilityDay; time: string; class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    AvailabilityGridPrimitive.Cell,
    {
      day: props.day,
      time: props.time,
      'data-slot': 'availability-grid-cell',
      class: cn(availabilityGridCellClassName, props.class),
    },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
