<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridTimeHeaderClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ time: string; class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    AvailabilityGridPrimitive.TimeHeader,
    {
      time: props.time,
      'data-slot': 'availability-grid-time-header',
      class: cn(availabilityGridTimeHeaderClassName, props.class),
    },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
