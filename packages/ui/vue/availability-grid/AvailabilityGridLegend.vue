<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridLegendClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.Legend
    data-slot="availability-grid-legend"
    :class="cn(availabilityGridLegendClassName, props.class)"
  >
    <slot />
  </AvailabilityGridPrimitive.Legend>
</template>
