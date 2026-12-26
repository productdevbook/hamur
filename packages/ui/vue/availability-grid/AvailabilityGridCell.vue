<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridCellClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.Cell
    data-slot="availability-grid-cell"
    :class="cn(availabilityGridCellClassName, props.class)"
  />
</template>
