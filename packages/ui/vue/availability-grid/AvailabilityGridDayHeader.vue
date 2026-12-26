<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridDayHeaderClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { AvailabilityDay } from '@hamur/ui-vue/availability-grid'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ day: AvailabilityDay; class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    AvailabilityGridPrimitive.DayHeader,
    {
      day: props.day,
      'data-slot': 'availability-grid-day-header',
      class: cn(availabilityGridDayHeaderClassName, props.class),
    },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
