<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridLegendItemClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ level: number; class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    AvailabilityGridPrimitive.LegendItem,
    {
      level: props.level,
      'data-slot': 'availability-grid-legend-item',
      class: cn(availabilityGridLegendItemClassName, props.class),
    },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
