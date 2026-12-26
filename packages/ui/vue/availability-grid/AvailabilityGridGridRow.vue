<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridGridRowClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.GridRow
    data-slot="availability-grid-grid-row"
    :class="cn(availabilityGridGridRowClassName, props.class)"
  >
    <slot />
  </AvailabilityGridPrimitive.GridRow>
</template>
