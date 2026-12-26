<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridCellClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { AvailabilityDay } from '@hamur/ui-vue/availability-grid'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ day: AvailabilityDay; time: string; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.Cell
    :day="props.day"
    :time="props.time"
    data-slot="availability-grid-cell"
    :class="cn(availabilityGridCellClassName, props.class)"
  />
</template>
