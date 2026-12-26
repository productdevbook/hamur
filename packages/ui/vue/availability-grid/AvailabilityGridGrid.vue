<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridGridClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.Grid
    v-slot="data"
    data-slot="availability-grid-grid"
    :class="cn(availabilityGridGridClassName, props.class)"
  >
    <slot v-bind="data" />
  </AvailabilityGridPrimitive.Grid>
</template>
