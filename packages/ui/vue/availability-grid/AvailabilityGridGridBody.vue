<script setup lang="ts">
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-vue/availability-grid'
import { availabilityGridGridBodyClassName } from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvailabilityGridPrimitive.GridBody
    data-slot="availability-grid-grid-body"
    :class="cn(availabilityGridGridBodyClassName, props.class)"
  >
    <slot />
  </AvailabilityGridPrimitive.GridBody>
</template>
