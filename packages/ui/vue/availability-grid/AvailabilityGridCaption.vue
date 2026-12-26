<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridCaptionClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.Caption
    data-slot="availability-grid-caption"
    :class="cn(availabilityGridCaptionClassName, props.class)"
  >
    <slot />
  </AvailabilityGridPrimitive.Caption>
</template>
