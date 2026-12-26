<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridDayHeaderClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { AvailabilityDay } from '@hamur/ui-vue/availability-grid'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ day: AvailabilityDay; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.DayHeader
    :day="props.day"
    data-slot="availability-grid-day-header"
    :class="cn(availabilityGridDayHeaderClassName, props.class)"
  />
</template>
