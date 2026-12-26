<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridActiveCellClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.ActiveCell
    data-slot="availability-grid-active-cell"
    :class="cn(availabilityGridActiveCellClassName, props.class)"
  />
</template>
