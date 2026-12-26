<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridGridHeaderClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.GridHeader
    data-slot="availability-grid-grid-header"
    :class="cn(availabilityGridGridHeaderClassName, props.class)"
  >
    <slot />
  </AvailabilityGridPrimitive.GridHeader>
</template>
